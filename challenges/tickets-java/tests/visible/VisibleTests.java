import java.util.*;

public class VisibleTests {
    static void eq(Object exp, Object act) { if (!Objects.equals(exp, act)) throw new AssertionError("expected " + exp + " but was " + act); }
    static Map<String, Object> m(Object... kv) { Map<String, Object> x = new HashMap<>(); for (int i = 0; i < kv.length; i += 2) x.put((String) kv[i], kv[i + 1]); return x; }
    @SuppressWarnings("unchecked") static Map<String, Object> body(TicketController.Response r) { return (Map<String, Object>) r.body(); }
    @SuppressWarnings("unchecked") static List<Map<String, Object>> rows(TicketController.Response r) { return (List<Map<String, Object>>) r.body(); }

    public static void createdTicketCanBeFetched(TestRunner.Api a) {
        TicketController.Response r = a.c.createTicket("c1", m("subject", "Refund not received"));
        eq(201, r.status());
        eq(200, a.c.getTicket("c1", String.valueOf(body(r).get("id"))).status());
    }

    public static void replyIsSavedOnTheTicket(TestRunner.Api a) {
        long id = a.seed("c1", "Login loop");
        eq(201, a.c.reply("c1", String.valueOf(id), m("message", "Still happening")).status());
        eq(1, ((List<?>) body(a.c.getTicket("c1", String.valueOf(id))).get("replies")).size());
    }

    public static void customerListsOnlyOwnTickets(TestRunner.Api a) {
        a.seed("c1", "Mine"); a.seed("c2", "Theirs");
        List<Map<String, Object>> list = rows(a.c.listTickets("c1", null));
        eq(1, list.size()); eq("c1", list.get(0).get("ownerId"));
    }

    public static void agentCanOpenAnyTicket(TestRunner.Api a) {
        long id = a.seed("c1", "Card declined");
        eq(200, a.c.getTicket("a1", String.valueOf(id)).status());
    }

    public static void replyWithoutMessageIs400(TestRunner.Api a) {
        long id = a.seed("c1", "Help");
        eq(400, a.c.reply("c1", String.valueOf(id), m()).status());
    }

    public static void closedTicketIsFinal(TestRunner.Api a) {
        long id = a.seed("c1", "Done");
        eq(200, a.c.changeStatus("admin", String.valueOf(id), m("status", "CLOSED")).status());
        eq(409, a.c.changeStatus("admin", String.valueOf(id), m("status", "OPEN")).status());
        eq(409, a.c.changeStatus("admin", String.valueOf(id), m("status", "CLOSED")).status());
    }

    public static void customerCannotResolveOwnTicket(TestRunner.Api a) {
        long id = a.seed("c1", "Self-service");
        eq(403, a.c.changeStatus("c1", String.valueOf(id), m("status", "RESOLVED")).status());
    }
}
