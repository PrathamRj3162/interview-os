import java.util.LinkedHashMap;
import java.util.Map;

/** Users and roles, loaded from config (lower-case in the config file, upper-cased on load). */
class UserDirectory {
    private final Map<String, User> users = new LinkedHashMap<>();

    static UserDirectory seeded() {
        UserDirectory d = new UserDirectory();
        String[][] config = {{"c1", "customer"}, {"c2", "customer"}, {"a1", "agent"}, {"a2", "agent"}, {"admin", "admin"}};
        for (String[] row : config) d.users.put(row[0], new User(row[0], row[1].toUpperCase()));
        return d;
    }

    User find(String id) { return id == null ? null : users.get(id.trim()); }
}
