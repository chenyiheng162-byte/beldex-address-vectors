// Reads "id TAB address" lines and prints "id TAB network TAB type TAB spend TAB view TAB payment id TAB re-encoded".
use beldex::util::address::AddressType;
use std::io::Read;
use std::str::FromStr;

fn main() {
    let mut input = String::new();
    std::io::stdin().read_to_string(&mut input).unwrap();
    for line in input.lines() {
        let (id, address) = line.split_once('\t').unwrap();
        match beldex::Address::from_str(address) {
            Err(_) => println!("{id}\treject"),
            Ok(a) => {
                let (kind, pid) = match a.addr_type {
                    AddressType::Standard => ("standard", String::new()),
                    AddressType::SubAddress => ("subaddress", String::new()),
                    AddressType::Integrated(p) => ("integrated", hex::encode(p.as_bytes())),
                };
                println!(
                    "{id}\t{:?}\t{kind}\t{}\t{}\t{pid}\t{a}",
                    a.network,
                    hex::encode(a.public_spend.as_bytes()),
                    hex::encode(a.public_view.as_bytes())
                );
            }
        }
    }
}
