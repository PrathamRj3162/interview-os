import java.util.List;
import java.util.Map;

/** Spring-style controller: authenticates, validates input, maps exceptions to status codes. Never 500 for client input. */
class TicketController {
    record Response(int status, Object body) {}
    interface Body { Response run(); }

    private final TicketService service;
    private final UserDirectory users;
    TicketController(TicketService service, UserDirectory users) { this.service = service; this.users = users; }

    Response createTicket(String userId, Map<String, Object> body) {
        return handle(() -> {
            User u = auth(userId);
            String subject = text(body, "subject", 120);
            return new Response(201, service.create(u, subject).toMap());
        });
    }

    Response getTicket(String userId, String id) {
        return handle(() -> new Response(200, service.visible(auth(userId), parseId(id)).toMap()));
    }

    Response listTickets(String userId, String status) {
        return handle(() -> {
            User u = auth(userId);
            String s = status == null ? null : status.trim().toUpperCase();
            if (s != null && !TicketService.STATUSES.contains(s)) throw new ApiException(400, "unknown status");
            List<Map<String, Object>> rows = service.list(u, s).stream().map(Ticket::toMap).toList();
            return new Response(200, rows);
        });
    }

    Response reply(String userId, String id, Map<String, Object> body) {
        return handle(() -> {
            User u = auth(userId);
            long ticketId = parseId(id);
            String message = text(body, "message", 2000);
            return new Response(201, service.reply(u, ticketId, message));
        });
    }

    Response changeStatus(String userId, String id, Map<String, Object> body) {
        return handle(() -> {
            User u = auth(userId);
            long ticketId = parseId(id);
            String to = text(body, "status", 20).toUpperCase();
            if (!TicketService.STATUSES.contains(to)) throw new ApiException(400, "unknown status");
            return new Response(200, service.changeStatus(u, ticketId, to).toMap());
        });
    }

    Response assign(String userId, String id, Map<String, Object> body) {
        return handle(() -> {
            User u = auth(userId);
            long ticketId = parseId(id);
            return new Response(200, service.assign(u, ticketId, text(body, "agentId", 64)).toMap());
        });
    }

    private User auth(String userId) {
        User u = users.find(userId);
        if (u == null) throw new ApiException(401, "sign in required");
        return u;
    }

    static long parseId(String raw) {
        try {
            long v = Long.parseLong(raw == null ? "" : raw.trim());
            if (v < 1) throw new ApiException(404, "ticket not found");
            return v;
        } catch (NumberFormatException e) { throw new ApiException(404, "ticket not found"); }
    }

    /** Required string field: trimmed, non-blank, at most `max` characters. */
    static String text(Map<String, Object> body, String field, int max) {
        if (body == null) throw new ApiException(400, "body required");
        Object raw = body.get(field);
        if (!(raw instanceof String s) || s.isBlank()) throw new ApiException(400, field + " is required");
        String v = s.strip();
        if (v.length() > max) throw new ApiException(400, field + " is too long");
        return v;
    }

    private Response handle(Body b) {
        try { return b.run(); }
        catch (ApiException e) { return new Response(e.status, Map.of("error", e.getMessage())); }
        catch (RuntimeException e) { return new Response(500, Map.of("error", "internal error")); }
    }
}
