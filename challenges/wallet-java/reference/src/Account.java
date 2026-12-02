import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.LinkedHashMap;
import java.util.Map;

class Account {
    final Long id;
    final String owner;
    BigDecimal balance;

    Account(Long id, String owner, BigDecimal balance) { this.id = id; this.owner = owner; this.balance = balance; }

    Map<String, Object> toMap() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", id); m.put("owner", owner); m.put("balance", balance.setScale(2, RoundingMode.UNNECESSARY).toPlainString());
        return m;
    }
}
