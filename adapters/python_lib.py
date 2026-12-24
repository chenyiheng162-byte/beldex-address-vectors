import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "upstream", "beldex-python-address-generator"))
from beldex.address import address, SubAddress, IntegratedAddress

NET = {"main": "mainnet", "test": "testnet", "dev": "devnet"}
PAYMENT_ID = "0123456789abcdef"
out = {}
for v in json.load(sys.stdin):
    try:
        a = address(v["address"])
        kind = "integrated" if isinstance(a, IntegratedAddress) else "subaddress" if isinstance(a, SubAddress) else "standard"
        r = {"accept": True, "network": NET[a.net], "type": kind, "spend": a.spend_key(), "view": a.view_key()}
        if kind == "integrated":
            r["paymentId"] = str(a.payment_id())
            try:
                r["base"] = str(a.base_address())
            except Exception as e:
                r["base"] = "error: " + type(e).__name__
        if kind == "standard":
            try:
                r["integrated"] = str(a.with_payment_id(PAYMENT_ID))
            except Exception as e:
                r["integrated"] = "error: " + type(e).__name__
        out[v["id"]] = r
    except Exception as e:
        out[v["id"]] = {"accept": False, "error": type(e).__name__ + ": " + str(e)[:80]}
json.dump(out, sys.stdout)
