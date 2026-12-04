import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.util.*;

/** Mini JUnit: every `public static void x(Api api)` in VisibleTests/HiddenTests is a test; fresh app per test. */
public class TestRunner {
    public static class Api {
        public final TicketRepository repo = new TicketRepository();
        public final UserDirectory users = UserDirectory.seeded();
        public final TicketController c = new TicketController(new TicketService(repo, users), users);
        /** Test fixture: puts a ticket straight into the repository (bypasses the create endpoint). */
        public long seed(String ownerId, String subject) { return repo.save(new Ticket(repo.nextId(), ownerId, subject)).id; }
    }
    public static void main(String[] args) throws Exception {
        List<String[]> ids = new ArrayList<>(); Map<String, Method> methods = new HashMap<>();
        for (String[] kc : new String[][]{{"visible", "VisibleTests"}, {"hidden", "HiddenTests"}}) {
            Class<?> cls; try { cls = Class.forName(kc[1]); } catch (ClassNotFoundException e) { continue; }
            Method[] ms = cls.getDeclaredMethods(); Arrays.sort(ms, Comparator.comparing(Method::getName));
            for (Method m : ms) if (Modifier.isStatic(m.getModifiers()) && Modifier.isPublic(m.getModifiers()) && !m.isSynthetic() && m.getParameterCount() == 1 && m.getParameterTypes()[0] == Api.class) {
                String id = kc[0] + "::" + m.getName(); ids.add(new String[]{id}); methods.put(id, m);
            }
        }
        List<String> order = new ArrayList<>(); for (String[] i : ids) order.add(i[0]);
        String only = System.getenv("ONLY"); if (only != null) order.retainAll(List.of(only));
        String seed = System.getenv("SEED"); if (seed != null) Collections.shuffle(order, new Random(Long.parseLong(seed)));
        StringBuilder json = new StringBuilder("{\"results\":[");
        for (int i = 0; i < order.size(); i++) {
            String id = order.get(i); boolean pass = true; String err = "";
            try { methods.get(id).invoke(null, new Api()); }
            catch (java.lang.reflect.InvocationTargetException e) { pass = false; err = String.valueOf(e.getCause()); }
            System.out.println((pass ? "PASS " : "FAIL ") + id + (err.isEmpty() ? "" : "  - " + err));
            json.append(i == 0 ? "" : ",").append("{\"id\":\"").append(id).append("\",\"pass\":").append(pass).append("}");
        }
        System.out.println("@@RESULTS@@" + json.append("]}"));
    }
}
