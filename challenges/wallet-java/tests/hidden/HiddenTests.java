import java.math.BigDecimal;
import java.util.*;
import java.util.concurrent.*;

public class HiddenTests {
    static void eq(Object exp, Object act) { VisibleTests.eq(exp, act); }
    static Map<String, Object> m(Object... kv) { return VisibleTests.m(kv); }
    static long acct(TestRunner.Api a, String bal) { return VisibleTests.acct(a, bal); }
    static String bal(TestRunner.Api a, long id) { return VisibleTests.bal(a, id); }
    static int tx(TestRunner.Api a, Object from, Object to, Object amt) { return a.c.transfer(m("from", from, "to", to, "amount", amt)).status(); }

    public static void createValidation(TestRunner.Api a) {
        eq(400, a.c.createAccount(null).status());
        for (Object owner : new Object[]{null, "", "   ", 5, "x".repeat(101)}) eq(400, a.c.createAccount(m("owner", owner)).status());
        for (Object init : new Object[]{"-1.00", "abc", 10, 10.5, "1.001", "1000000.01", "NaN", ""}) eq(400, a.c.createAccount(m("owner", "o", "initial", init)).status());
        eq(201, a.c.createAccount(m("owner", "  Rohin  ")).status());
        eq("Rohin", ((Map<?, ?>) a.c.getAccount("1").body()).get("owner"));
        eq("0.00", bal(a, 1));
    }
    public static void amountValidation(TestRunner.Api a) {
        long x = acct(a, "100.00"), y = acct(a, "0");
        for (Object amt : new Object[]{null, 10, 10.0, "-5.00", "0", "-0.00", "abc", "", " ", "1e-3", "1000000.01", "0.001"}) eq(400, tx(a, x, y, amt));
        eq("100.00", bal(a, x));
    }
    public static void amountFormatsAccepted(TestRunner.Api a) {
        long x = acct(a, "100.00"), y = acct(a, "0");
        for (Object amt : new Object[]{"1", "1.5", " 2.25 ", "1e1"}) eq(200, tx(a, x, y, amt));
        eq("85.25", bal(a, x)); eq("14.75", bal(a, y));
    }
    public static void idValidation(TestRunner.Api a) {
        long y = acct(a, "0");
        for (Object id : new Object[]{null, "abc", 0, -1, "1.5", 1.0, ""}) eq(400, tx(a, id, y, "1.00"));
        for (String id : new String[]{"abc", "0", "-3", "", "9999999999999999999999"}) eq(400, a.c.getAccount(id).status());
        eq(404, a.c.getAccount("77").status());
    }
    public static void idsAsStringsWork(TestRunner.Api a) {
        long x = acct(a, "10.00"), y = acct(a, "0");
        eq(200, tx(a, String.valueOf(x), " " + y + " ", "1.00"));
    }
    public static void unknownSourceIs404(TestRunner.Api a) { long y = acct(a, "0"); eq(404, tx(a, 500L, y, "1.00")); }
    public static void insufficientIs409AndNothingMoves(TestRunner.Api a) {
        long x = acct(a, "10.00"), y = acct(a, "5.00");
        eq(409, tx(a, x, y, "10.01")); eq("10.00", bal(a, x)); eq("5.00", bal(a, y));
    }
    public static void selfTransferSmallIds(TestRunner.Api a) { long x = acct(a, "10.00"); eq(400, tx(a, x, x, "1.00")); }
    public static void selfTransferMixedTypes(TestRunner.Api a) {
        long id = 0; for (int i = 0; i < 300; i++) id = acct(a, "1.00");
        eq(400, tx(a, id, String.valueOf(id), "1.00")); eq(400, tx(a, (int) id, id, "1.00"));
    }
    public static void idempotencyDifferentPayloadIs422(TestRunner.Api a) {
        long x = acct(a, "100.00"), y = acct(a, "0");
        eq(200, a.c.transfer(m("from", x, "to", y, "amount", "10.00", "idempotencyKey", "k")).status());
        eq(422, a.c.transfer(m("from", x, "to", y, "amount", "11.00", "idempotencyKey", "k")).status());
        eq("90.00", bal(a, x));
    }
    public static void idempotencySameAmountDifferentScale(TestRunner.Api a) {
        long x = acct(a, "100.00"), y = acct(a, "0");
        Object first = a.c.transfer(m("from", x, "to", y, "amount", "10", "idempotencyKey", "k")).body();
        Object second = a.c.transfer(m("from", x, "to", y, "amount", "10.00", "idempotencyKey", "k")).body();
        eq(((Map<?, ?>) first).get("transferId"), ((Map<?, ?>) second).get("transferId")); eq("90.00", bal(a, x));
    }
    public static void idempotencyKeyValidation(TestRunner.Api a) {
        long x = acct(a, "100.00"), y = acct(a, "0");
        for (Object k : new Object[]{"", "  ", 5, "k".repeat(65)}) eq(400, a.c.transfer(m("from", x, "to", y, "amount", "1.00", "idempotencyKey", k)).status());
    }
    public static void failedRequestWithKeyCanBeRetried(TestRunner.Api a) {
        long x = acct(a, "5.00"), y = acct(a, "0");
        Map<String, Object> req = m("from", x, "to", y, "amount", "10.00", "idempotencyKey", "retry");
        eq(409, a.c.transfer(req).status());
        a.c.transfer(m("from", y, "to", x, "amount", "0.01"));
        a.c.createAccount(m("owner", "z", "initial", "100.00"));
        eq(409, a.c.transfer(req).status());
    }
    public static void transferIdsIncrease(TestRunner.Api a) {
        long x = acct(a, "10.00"), y = acct(a, "0");
        long t1 = (Long) ((Map<?, ?>) a.c.transfer(m("from", x, "to", y, "amount", "1.00")).body()).get("transferId");
        long t2 = (Long) ((Map<?, ?>) a.c.transfer(m("from", x, "to", y, "amount", "1.00")).body()).get("transferId");
        if (t2 <= t1) throw new AssertionError("transfer ids must increase");
    }
    public static void maxBalanceArithmeticIsExact(TestRunner.Api a) {
        long x = acct(a, "1000000.00"), y = acct(a, "0");
        for (int i = 0; i < 100; i++) eq(200, tx(a, x, y, "0.10"));
        eq("999990.00", bal(a, x)); eq("10.00", bal(a, y));
    }
    public static void concurrentTransfersConserveMoney(TestRunner.Api a) throws Exception {
        long[] ids = new long[4]; for (int i = 0; i < 4; i++) ids[i] = acct(a, "100.00");
        ExecutorService pool = Executors.newFixedThreadPool(8); List<Future<?>> fs = new ArrayList<>();
        for (int i = 0; i < 400; i++) { final int k = i; fs.add(pool.submit(() -> tx(a, ids[k % 4], ids[(k + 1) % 4], "3.00"))); }
        for (Future<?> f : fs) f.get(); pool.shutdown();
        BigDecimal sum = BigDecimal.ZERO; for (long id : ids) { BigDecimal b = new BigDecimal(bal(a, id)); if (b.signum() < 0) throw new AssertionError("negative balance"); sum = sum.add(b); }
        eq(new BigDecimal("400.00"), sum);
    }
    public static void nullBodyIs400(TestRunner.Api a) { eq(400, a.c.transfer(null).status()); }
    public static void errorBodiesNeverLeakStackTraces(TestRunner.Api a) {
        Object b = a.c.transfer(m("from", "x")).body();
        if (String.valueOf(b).contains("Exception")) throw new AssertionError("leaked: " + b);
    }
}
