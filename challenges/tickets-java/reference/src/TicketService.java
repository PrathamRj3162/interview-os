import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

class TicketService {
    static final Set<String> STATUSES = Set.of("OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED");
    private final TicketRepository repo;
    private final UserDirectory users;

    TicketService(TicketRepository repo, UserDirectory users) { this.repo = repo; this.users = users; }

    static boolean isAdmin(User u) { return "ADMIN".equals(u.role()); }
    static boolean isStaff(User u) { return "AGENT".equals(u.role()) || isAdmin(u); }

    synchronized Ticket create(User u, String subject) {
        Ticket t = new Ticket(repo.nextId(), u.id(), subject);
        return repo.save(t);
    }

    /** Customers only ever see their own tickets; anything else is "not found", never "forbidden". */
    Ticket visible(User u, long id) {
        Ticket t = repo.findById(id);
        if (t == null || (!isStaff(u) && !t.ownerId.equals(u.id()))) throw new ApiException(404, "ticket not found");
        return t;
    }

    List<Ticket> list(User u, String status) {
        return repo.findAll().stream()
            .filter(t -> isStaff(u) || t.ownerId.equals(u.id()))
            .filter(t -> status == null || t.status.equals(status))
            .toList();
    }

    synchronized Map<String, Object> reply(User u, long id, String message) {
        Ticket t = visible(u, id);
        if (t.status.equals("CLOSED")) throw new ApiException(409, "ticket is closed");
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("authorId", u.id()); r.put("message", message);
        t.replies.add(r);
        return r;
    }

    synchronized Ticket changeStatus(User u, long id, String to) {
        Ticket t = visible(u, id);
        String from = t.status;
        if (from.equals("CLOSED")) throw new ApiException(409, "a closed ticket cannot change");
        if (!isStaff(u) && !to.equals("CLOSED")) throw new ApiException(403, "customers can only close their own tickets");
        boolean ok = to.equals("CLOSED")
            || (from.equals("OPEN") && to.equals("IN_PROGRESS"))
            || (from.equals("IN_PROGRESS") && (to.equals("RESOLVED") || to.equals("OPEN")))
            || (from.equals("RESOLVED") && to.equals("OPEN"));
        if (!ok) throw new ApiException(409, "cannot move " + from + " to " + to);
        t.status = to;
        return t;
    }

    synchronized Ticket assign(User u, long id, String agentId) {
        if (!isAdmin(u)) throw new ApiException(403, "only admins assign tickets");
        Ticket t = visible(u, id);
        User agent = users.find(agentId);
        if (agent == null || !"AGENT".equals(agent.role())) throw new ApiException(400, "assignee must be an agent");
        if (t.status.equals("CLOSED")) throw new ApiException(409, "ticket is closed");
        t.assigneeId = agent.id();
        return t;
    }
}
