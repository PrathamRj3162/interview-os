import java.util.*;
import java.util.concurrent.*;

public class HiddenTests {
    static void eq(Object exp, Object act) { VisibleTests.eq(exp, act); }
    static Map<String, Object> m(Object... kv) { return VisibleTests.m(kv); }
    static Map<String, Object> body(TicketController.Response r) { return VisibleTests.body(r); }
    static List<Map<String, Object>> rows(TicketController.Response r) { return VisibleTests.rows(r); }
    static String s(long id) { return String.valueOf(id); }
    static String status(TestRunner.Api a, long id) { return (String) body(a.c.getTicket("admin", s(id))).get("status"); }

    // --- authentication ---
    public static void unknownOrMissingUserIs401Everywhere(TestRunner.Api a) {
        long id = a.seed("c1", "x");
        for (String u : new String[]{null, "", "  ", "ghost", "C1"}) {
            eq(401, a.c.createTicket(u, m("subject", "s")).status());
            eq(401, a.c.getTicket(u, s(id)).status());
            eq(401, a.c.listTickets(u, null).status());
            eq(401, a.c.reply(u, s(id), m("message", "m")).status());
            eq(401, a.c.changeStatus(u, s(id), m("status", "CLOSED")).status());
            eq(401, a.c.assign(u, s(id), m("agentId", "a1")).status());
        }
    }
    public static void userIdIsTrimmed(TestRunner.Api a) { eq(200, a.c.listTickets(" c1 ", null).status()); }

    // --- create ---
    public static void createValidation(TestRunner.Api a) {
        eq(400, a.c.createTicket("c1", null).status());
        for (Object subj : new Object[]{null, "", "   ", "\n\t", 5, "x".repeat(121)}) eq(400, a.c.createTicket("c1", m("subject", subj)).status());
        eq(0, rows(a.c.listTickets("admin", null)).size());
    }
    public static void createTrimsAndDefaults(TestRunner.Api a) {
        Map<String, Object> t = body(a.c.createTicket("c1", m("subject", "  Broken app  ", "status", "CLOSED", "ownerId", "c2", "id", 99)));
        eq("Broken app", t.get("subject")); eq("OPEN", t.get("status")); eq("c1", t.get("ownerId")); eq(1L, t.get("id")); eq(null, t.get("assigneeId"));
    }
    public static void exactly120CharsIsAllowed(TestRunner.Api a) { eq(201, a.c.createTicket("c1", m("subject", "x".repeat(120))).status()); }
    public static void staffCanCreateTicketsToo(TestRunner.Api a) { eq(201, a.c.createTicket("a1", m("subject", "internal")).status()); }
    public static void idsIncreaseAndAreNeverReused(TestRunner.Api a) {
        long x = (Long) body(a.c.createTicket("c1", m("subject", "a"))).get("id");
        long y = (Long) body(a.c.createTicket("c2", m("subject", "b"))).get("id");
        if (y <= x) throw new AssertionError("ids must increase");
    }

    // --- visibility (IDOR) ---
    public static void customerCannotSeeOthersTicket(TestRunner.Api a) {
        long id = a.seed("c2", "private");
        eq(404, a.c.getTicket("c1", s(id)).status());
        eq(404, a.c.reply("c1", s(id), m("message", "hi")).status());
        eq(404, a.c.changeStatus("c1", s(id), m("status", "CLOSED")).status());
        eq("OPEN", status(a, id));
    }
    public static void notVisibleAndMissingLookTheSame(TestRunner.Api a) {
        long id = a.seed("c2", "private");
        eq(a.c.getTicket("c1", s(id)).body(), a.c.getTicket("c1", "999").body());
    }
    public static void malformedIdsAre404(TestRunner.Api a) {
        for (String id : new String[]{null, "", "abc", "0", "-1", "1.5", "99999999999999999999", " 7 "}) eq(404, a.c.getTicket("admin", id).status());
    }
    public static void allStaffSeeEverything(TestRunner.Api a) {
        a.seed("c1", "a"); a.seed("c2", "b");
        for (String u : new String[]{"a1", "a2", "admin"}) eq(2, rows(a.c.listTickets(u, null)).size());
    }
    public static void listFilterAndValidation(TestRunner.Api a) {
        long x = a.seed("c1", "a"); a.seed("c1", "b");
        a.c.changeStatus("a1", s(x), m("status", "IN_PROGRESS"));
        eq(1, rows(a.c.listTickets("c1", "in_progress")).size());
        eq(1, rows(a.c.listTickets("c1", " OPEN ")).size());
        eq(400, a.c.listTickets("c1", "DONE").status());
        eq(400, a.c.listTickets("c1", "").status());
    }
    public static void listIsOrderedById(TestRunner.Api a) {
        for (int i = 0; i < 5; i++) a.seed(i % 2 == 0 ? "c1" : "c2", "t" + i);
        List<Long> ids = rows(a.c.listTickets("admin", null)).stream().map(r -> (Long) r.get("id")).toList();
        eq(List.of(1L, 2L, 3L, 4L, 5L), ids);
    }
    public static void emptyListIsEmptyArrayNot404(TestRunner.Api a) { eq(200, a.c.listTickets("c1", null).status()); eq(0, rows(a.c.listTickets("c1", null)).size()); }

    // --- replies ---
    public static void replyValidation(TestRunner.Api a) {
        long id = a.seed("c1", "x");
        eq(400, a.c.reply("c1", s(id), null).status());
        for (Object msg : new Object[]{null, "", "   ", 42, List.of("hi"), "y".repeat(2001)}) eq(400, a.c.reply("c1", s(id), m("message", msg)).status());
        eq(0, ((List<?>) body(a.c.getTicket("c1", s(id))).get("replies")).size());
    }
    public static void replyBoundaryAndTrim(TestRunner.Api a) {
        long id = a.seed("c1", "x");
        eq(201, a.c.reply("c1", s(id), m("message", "z".repeat(2000))).status());
        eq("hello", body(a.c.reply("c1", s(id), m("message", "  hello \n"))).get("message"));
    }
    public static void staffCanReplyAndAuthorIsRecorded(TestRunner.Api a) {
        long id = a.seed("c1", "x");
        a.c.reply("a2", s(id), m("message", "On it")); a.c.reply("c1", s(id), m("message", "Thanks"));
        List<?> rs = (List<?>) body(a.c.getTicket("c1", s(id))).get("replies");
        eq(2, rs.size()); eq("a2", ((Map<?, ?>) rs.get(0)).get("authorId")); eq("c1", ((Map<?, ?>) rs.get(1)).get("authorId"));
    }
    public static void cannotReplyToClosedTicket(TestRunner.Api a) {
        long id = a.seed("c1", "x"); a.c.changeStatus("c1", s(id), m("status", "CLOSED"));
        eq(409, a.c.reply("c1", s(id), m("message", "one more thing")).status());
        eq(409, a.c.reply("a1", s(id), m("message", "staff too")).status());
    }
    public static void returnedTicketCannotBeMutatedFromOutside(TestRunner.Api a) {
        long id = a.seed("c1", "x"); a.c.reply("c1", s(id), m("message", "one"));
        Object replies = body(a.c.getTicket("c1", s(id))).get("replies");
        try { ((List<Object>) replies).clear(); } catch (UnsupportedOperationException ignored) { }
        eq(1, ((List<?>) body(a.c.getTicket("c1", s(id))).get("replies")).size());
    }
    public static void unicodeRepliesRoundTrip(TestRunner.Api a) {
        long id = a.seed("c1", "x");
        eq("पैसा वापस नहीं आया 😟", body(a.c.reply("c1", s(id), m("message", "पैसा वापस नहीं आया 😟"))).get("message"));
    }

    // --- status machine ---
    public static void fullStaffLifecycle(TestRunner.Api a) {
        long id = a.seed("c1", "x");
        for (String to : new String[]{"IN_PROGRESS", "RESOLVED", "OPEN", "IN_PROGRESS", "OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"}) eq(200, a.c.changeStatus("a1", s(id), m("status", to)).status());
        eq("CLOSED", status(a, id));
    }
    public static void illegalTransitionsAre409AndChangeNothing(TestRunner.Api a) {
        long id = a.seed("c1", "x");
        eq(409, a.c.changeStatus("a1", s(id), m("status", "RESOLVED")).status());
        eq(409, a.c.changeStatus("a1", s(id), m("status", "OPEN")).status());
        eq("OPEN", status(a, id));
    }
    public static void closedIsTerminalForEveryone(TestRunner.Api a) {
        long id = a.seed("c1", "x"); a.c.changeStatus("a1", s(id), m("status", "CLOSED"));
        for (String u : new String[]{"c1", "a1", "admin"}) for (String to : new String[]{"OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"}) eq(409, a.c.changeStatus(u, s(id), m("status", to)).status());
    }
    public static void customerMayCloseOwnFromAnyOpenState(TestRunner.Api a) {
        long x = a.seed("c1", "x"), y = a.seed("c1", "y");
        a.c.changeStatus("a1", s(y), m("status", "IN_PROGRESS"));
        eq(200, a.c.changeStatus("c1", s(x), m("status", "closed")).status());
        eq(200, a.c.changeStatus("c1", s(y), m("status", " Closed ")).status());
    }
    public static void customerCannotMoveToAnyOtherStatus(TestRunner.Api a) {
        long id = a.seed("c1", "x");
        for (String to : new String[]{"IN_PROGRESS", "RESOLVED", "OPEN"}) eq(403, a.c.changeStatus("c1", s(id), m("status", to)).status());
        eq("OPEN", status(a, id));
    }
    public static void unknownStatusIs400(TestRunner.Api a) {
        long id = a.seed("c1", "x");
        for (Object st : new Object[]{null, "", "DONE", 3, "OPEN;DROP"}) eq(400, a.c.changeStatus("a1", s(id), m("status", st)).status());
        eq(400, a.c.changeStatus("a1", s(id), null).status());
    }

    // --- assignment (admins only) ---
    public static void adminAssignsAgents(TestRunner.Api a) {
        long id = a.seed("c1", "x");
        eq("a2", body(a.c.assign("admin", s(id), m("agentId", " a2 "))).get("assigneeId"));
        eq("a1", body(a.c.assign("admin", s(id), m("agentId", "a1"))).get("assigneeId"));
    }
    public static void onlyAdminsAssign(TestRunner.Api a) {
        long id = a.seed("c1", "x");
        eq(403, a.c.assign("a1", s(id), m("agentId", "a1")).status());
        eq(403, a.c.assign("c1", s(id), m("agentId", "a1")).status());
        eq(null, body(a.c.getTicket("admin", s(id))).get("assigneeId"));
    }
    public static void assigneeMustBeAnAgent(TestRunner.Api a) {
        long id = a.seed("c1", "x");
        for (Object who : new Object[]{"c1", "admin", "ghost", "", null, 7}) eq(400, a.c.assign("admin", s(id), m("agentId", who)).status());
    }
    public static void assignUnknownTicketIs404AndClosedIs409(TestRunner.Api a) {
        eq(404, a.c.assign("admin", "42", m("agentId", "a1")).status());
        long id = a.seed("c1", "x"); a.c.changeStatus("admin", s(id), m("status", "CLOSED"));
        eq(409, a.c.assign("admin", s(id), m("agentId", "a1")).status());
    }

    // --- robustness ---
    public static void errorBodiesNeverLeakExceptions(TestRunner.Api a) {
        long id = a.seed("c1", "x");
        for (TicketController.Response r : List.of(a.c.reply("c1", s(id), m("message", 5)), a.c.changeStatus("a1", s(id), m("status", 5)), a.c.createTicket("c1", null)))
            if (String.valueOf(r.body()).contains("Exception")) throw new AssertionError("leaked: " + r.body());
    }
    public static void concurrentRepliesAreAllKept(TestRunner.Api a) throws Exception {
        long id = a.seed("c1", "busy");
        ExecutorService pool = Executors.newFixedThreadPool(8); List<Future<?>> fs = new ArrayList<>();
        for (int i = 0; i < 200; i++) { final int k = i; fs.add(pool.submit(() -> a.c.reply(k % 2 == 0 ? "c1" : "a1", s(id), m("message", "m" + k)))); }
        for (Future<?> f : fs) f.get(); pool.shutdown();
        eq(200, ((List<?>) body(a.c.getTicket("c1", s(id))).get("replies")).size());
    }
    public static void concurrentCreatesGetUniqueIds(TestRunner.Api a) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(8); List<Future<TicketController.Response>> fs = new ArrayList<>();
        for (int i = 0; i < 200; i++) fs.add(pool.submit(() -> a.c.createTicket("c1", m("subject", "s"))));
        Set<Object> ids = new HashSet<>(); for (Future<TicketController.Response> f : fs) ids.add(body(f.get()).get("id")); pool.shutdown();
        eq(200, ids.size());
    }
}
