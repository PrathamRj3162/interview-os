import java.util.*;

public class VisibleTests {
    static void eq(Object exp, Object act) { if (!Objects.equals(exp, act)) throw new AssertionError("expected " + exp + " but was " + act); }
    static Map<String, Object> m(Object... kv) { Map<String, Object> x = new HashMap<>(); for (int i = 0; i < kv.length; i += 2) x.put((String) kv[i], kv[i + 1]); return x; }
    static long acct(TestRunner.Api a, String bal) { return (Long) ((Map<?, ?>) a.c.createAccount(m("owner", "o", "initial", bal)).body()).get("id"); }
    static String bal(TestRunner.Api a, long id) { return (String) ((Map<?, ?>) a.c.getAccount(String.valueOf(id)).body()).get("balance"); }

    public static void unknownAccountIs404(TestRunner.Api a) { eq(404, a.c.getAccount("42").status()); }

    public static void selfTransferRejectedForLargeIds(TestRunner.Api a) {
        long id = 0; for (int i = 0; i < 150; i++) id = acct(a, "100.00");
        eq(400, a.c.transfer(m("from", id, "to", id, "amount", "1.00")).status());
        eq("100.00", bal(a, id));
    }

    public static void zeroWithDecimalsRejected(TestRunner.Api a) {
        long x = acct(a, "10.00"), y = acct(a, "0");
        eq(400, a.c.transfer(m("from", x, "to", y, "amount", "0.00")).status());
    }

    public static void canTransferEntireBalance(TestRunner.Api a) {
        long x = acct(a, "25.50"), y = acct(a, "0");
        eq(200, a.c.transfer(m("from", x, "to", y, "amount", "25.50")).status());
        eq("0.00", bal(a, x));
    }

    public static void retryWithSameKeyDoesNotDoubleCharge(TestRunner.Api a) {
        long x = acct(a, "100.00"), y = acct(a, "0");
        Map<String, Object> req = m("from", x, "to", y, "amount", "30.00", "idempotencyKey", "pay-1");
        eq(200, a.c.transfer(req).status()); eq(200, a.c.transfer(req).status());
        eq("70.00", bal(a, x)); eq("30.00", bal(a, y));
    }

    public static void unknownDestinationLeavesSourceUntouched(TestRunner.Api a) {
        long x = acct(a, "50.00");
        eq(404, a.c.transfer(m("from", x, "to", 999L, "amount", "20.00")).status());
        eq("50.00", bal(a, x));
    }

    public static void subPaisaAmountsRejected(TestRunner.Api a) {
        long x = acct(a, "10.00"), y = acct(a, "0");
        eq(400, a.c.transfer(m("from", x, "to", y, "amount", "1.005")).status());
    }
}
