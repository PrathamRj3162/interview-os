import java.math.BigDecimal;
import java.util.Map;

/** Spring-style controller: parses/validates input, maps exceptions to status codes. Never returns 500 for client input. */
class WalletController {
    record Response(int status, Object body) {}

    private final WalletService service;
    WalletController(WalletService service) { this.service = service; }

    Response createAccount(Map<String, Object> body) {
        return handle(() -> {
            if (body == null) throw new ApiException(400, "body required");
            Object owner = body.get("owner");
            if (!(owner instanceof String s) || s.isBlank() || s.length() > 100) throw new ApiException(400, "owner required (1..100 chars)");
            BigDecimal initial = body.containsKey("initial") ? money(body.get("initial"), true) : new BigDecimal("0.00");
            return new Response(201, service.create(((String) owner).trim(), initial).toMap());
        });
    }

    Response getAccount(String id) {
        return handle(() -> new Response(200, service.get(parseId(id)).toMap()));
    }

    Response transfer(Map<String, Object> body) {
        return handle(() -> {
            if (body == null) throw new ApiException(400, "body required");
            Long from = parseId(body.get("from")), to = parseId(body.get("to"));
            BigDecimal amount = money(body.get("amount"), false);
            Object key = body.get("idempotencyKey");
            if (key != null && (!(key instanceof String k) || k.isBlank() || k.length() > 64)) throw new ApiException(400, "idempotencyKey must be 1..64 chars");
            return new Response(200, service.transfer(from, to, amount, (String) key));
        });
    }

    static Long parseId(Object raw) {
        try {
            long v = raw instanceof Number n && !(raw instanceof Double) && !(raw instanceof Float) ? n.longValue() : Long.parseLong(String.valueOf(raw).trim());
            if (v < 1) throw new ApiException(400, "id must be a positive integer");
            return Long.valueOf(v);
        } catch (NumberFormatException e) { throw new ApiException(400, "id must be a positive integer"); }
    }

    /** Money arrives as a string ("10.50") to avoid double rounding. At most 2 decimals, 0 < amount <= MAX (or >= 0 for opening balance). */
    static BigDecimal money(Object raw, boolean allowZero) {
        if (!(raw instanceof String s)) throw new ApiException(400, "amount must be a decimal string like \"10.50\"");
        BigDecimal v;
        try { v = new BigDecimal(s.trim()); } catch (NumberFormatException e) { throw new ApiException(400, "amount is not a number"); }
        if (v.scale() > 2) throw new ApiException(400, "at most 2 decimal places");
        if (allowZero ? v.signum() < 0 : v.signum() <= 0) throw new ApiException(400, "amount must be positive");
        if (v.compareTo(WalletService.MAX) > 0) throw new ApiException(400, "amount too large");
        return v.setScale(2);
    }

    interface Body { Response run(); }
    private Response handle(Body b) {
        try { return b.run(); }
        catch (ApiException e) { return new Response(e.status, Map.of("error", e.getMessage())); }
        catch (RuntimeException e) { return new Response(500, Map.of("error", "internal error")); }
    }
}
