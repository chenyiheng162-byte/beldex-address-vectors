import com.beldex.AddressValidator;
import java.nio.charset.StandardCharsets;
import java.util.*;

/** Reads "id TAB address" lines and prints "id TAB valid TAB network TAB type". */
public class Adapter {
    public static void main(String[] args) throws Exception {
        String in = new String(System.in.readAllBytes(), StandardCharsets.UTF_8);
        for (String line : in.split("\n")) {
            if (line.isEmpty()) continue;
            String[] p = line.split("\t", -1);
            Map<String, String> r;
            try {
                r = AddressValidator.ValidateBeldexAddress(p[1]);
            } catch (RuntimeException e) { // Map.of rejects a null exception message
                r = Map.of("valid", "false");
            }
            System.out.println(p[0] + "\t" + r.get("valid") + "\t" + r.getOrDefault("network", "") + "\t" + r.getOrDefault("type", ""));
        }
    }
}
