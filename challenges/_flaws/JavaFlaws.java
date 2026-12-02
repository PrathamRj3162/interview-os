import java.util.*;
import java.util.function.*;

/** Planted flaws (Java). correct/flawed are lambdas; flaw must pass the sample and fail an edge. */
public class JavaFlaws {
    record Case(Object[] args, Object expected) {}
    record Flaw(String id, String tell, Function<Object[], Object> correct, Function<Object[], Object> flawed, List<Case> sample, List<Case> edge) {}
    static Case c(Object exp, Object... args) { return new Case(args, exp); }

    public static void main(String[] a) {
        List<Flaw> fs = List.of(
            new Flaw("JAVA-INTEGER-EQ", "Integer == compares references; only -128..127 are cached",
                x -> { Map<String,Integer> m = (Map<String,Integer>) x[0]; return m.get("a").equals(m.get("b")); },
                x -> { Map<String,Integer> m = (Map<String,Integer>) x[0]; return m.get("a") == m.get("b"); },
                List.of(c(true, new HashMap<>(Map.of("a", 5, "b", 5)))), List.of(c(true, new HashMap<>(Map.of("a", 1000, "b", 1000))))),
            new Flaw("JAVA-MID-OVERFLOW", "(lo + hi) / 2 overflows int when searching an answer range up to 2e9",
                x -> { int t = (int) x[0]; int lo = 0, hi = Integer.MAX_VALUE - 1; while (lo < hi) { int m = lo + (hi - lo) / 2; if (m < t) lo = m + 1; else hi = m; } return lo; },
                x -> { int t = (int) x[0]; int lo = 0, hi = Integer.MAX_VALUE - 1; int guard = 0; while (lo < hi && guard++ < 200) { int m = (lo + hi) / 2; if (m < t) lo = m + 1; else hi = m; } return lo; },
                List.of(c(1000, 1000)), List.of(c(2_000_000_000, 2_000_000_000))),
            new Flaw("JAVA-INT-SUM", "sum of up to 1e5 values of 1e9 needs long",
                x -> { long s = 0; for (int v : (int[]) x[0]) s += v; return s; },
                x -> { int s = 0; for (int v : (int[]) x[0]) s += v; return (long) s; },
                List.of(c(6L, (Object) new int[]{1, 2, 3})), List.of(c(3_000_000_000L, (Object) new int[]{1_000_000_000, 1_000_000_000, 1_000_000_000}))),
            new Flaw("JAVA-STRING-EQ", "== on Strings compares references; strings built at runtime differ",
                x -> ((String) x[0]).equals(new StringBuilder((String) x[1]).toString()),
                x -> (String) x[0] == ((String) x[1]).intern(),
                List.of(c(true, "abc", "abc")), List.of(c(true, new String("abc"), "abc"))),
            new Flaw("JAVA-REMOVE-INDEX", "list.remove(int) removes by INDEX, not value, for List<Integer>",
                x -> { List<Integer> l = new ArrayList<>((List<Integer>) x[0]); l.remove(Integer.valueOf((int) x[1])); return l; },
                x -> { List<Integer> l = new ArrayList<>((List<Integer>) x[0]); l.remove((int) x[1]); return l; },
                List.of(c(List.of(0, 2), List.of(0, 1, 2), 1)), List.of(c(List.of(5, 9), List.of(5, 7, 9), 7)))
        );
        int bad = 0;
        for (Flaw f : fs) {
            boolean cOk = true, looks = true; List<Integer> caught = new ArrayList<>();
            List<Case> all = new ArrayList<>(f.sample()); all.addAll(f.edge());
            for (Case k : all) cOk &= Objects.equals(run(f.correct(), k.args()), k.expected());
            for (Case k : f.sample()) looks &= Objects.equals(run(f.flawed(), k.args()), k.expected());
            for (int i = 0; i < f.edge().size(); i++) if (!Objects.equals(run(f.flawed(), f.edge().get(i).args()), f.edge().get(i).expected())) caught.add(i);
            boolean good = cOk && looks && !caught.isEmpty(); if (!good) bad++;
            System.out.printf("%s %-18s correct=%s flaw-passes-sample=%s caught-by-edge=%s%n", good ? "PASS" : "FAIL", f.id(), cOk, looks, caught);
        }
        System.out.println(bad == 0 ? "\nALL GOOD" : "\n" + bad + " PROBLEMS"); System.exit(bad == 0 ? 0 : 1);
    }
    static Object run(Function<Object[], Object> fn, Object[] args) { try { return fn.apply(args); } catch (Throwable t) { return t; } }
}
