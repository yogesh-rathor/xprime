# XPrime - Tally Prime XML generator helpers

import xml.sax.saxutils as saxutils


def escape_xml(text):
    """Safely escape a string for inclusion in XML."""
    if text is None:
        return ""
    return saxutils.escape(str(text), {"'": "&apos;", '"': "&quot;"})


def envelope_header():
    return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<ENVELOPE>',
        '  <HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER>',
        '  <BODY>',
        '    <IMPORTDATA>',
        '      <REQUESTDESC><REPORTNAME>All Masters</REPORTNAME></REQUESTDESC>',
        '      <REQUESTDATA>',
        '        <TALLYMESSAGE xmlns:UDF="TallyUDF">',
    ]


def envelope_footer():
    return [
        '        </TALLYMESSAGE>',
        '      </REQUESTDATA>',
        '    </IMPORTDATA>',
        '  </BODY>',
        '</ENVELOPE>',
    ]


def voucher_open(vch_type="Sales", action="Create", vch_date="", ref="", party_ledger=""):
    lines = []
    date_str = vch_date.replace("-", "") if vch_date else ""
    lines.append(f'          <VOUCHER VCHTYPE="{escape_xml(vch_type)}" ACTION="{escape_xml(action)}">')
    if date_str:
        lines.append(f'            <DATE>{date_str}</DATE>')
    lines.append(f'            <VOUCHERTYPENAME>{escape_xml(vch_type)}</VOUCHERTYPENAME>')
    if ref:
        lines.append(f'            <REFERENCE>{escape_xml(ref)}</REFERENCE>')
    if party_ledger:
        lines.append(f'            <PARTYLEDGERNAME>{escape_xml(party_ledger)}</PARTYLEDGERNAME>')
    return lines


def voucher_close():
    return ['          </VOUCHER>']


def ledger_entry(ledger_name, amount, is_deemed_positive="No"):
    return [
        '            <ALLLEDGERENTRIES.LIST>',
        f'              <LEDGERNAME>{escape_xml(ledger_name)}</LEDGERNAME>',
        f'              <ISDEEDEDPOSITIVE>{escape_xml(is_deemed_positive)}</ISDEEDEDPOSITIVE>',
        f'              <AMOUNT>{float(amount or 0):.2f}</AMOUNT>',
        '            </ALLLEDGERENTRIES.LIST>',
    ]


def inventory_entry(item_name, unit, qty, rate, amount):
    return [
        '            <ALLINVENTORYENTRIES.LIST>',
        f'              <STOCKITEMNAME>{escape_xml(item_name)}</STOCKITEMNAME>',
        f'              <UNIT>{escape_xml(unit)}</UNIT>',
        '              <ISDEEDEDPOSITIVE>No</ISDEEDEDPOSITIVE>',
        f'              <QUANTITY>{float(qty or 0):.2f}</QUANTITY>',
        f'              <RATE>{float(rate or 0):.2f}</RATE>',
        f'              <AMOUNT>{float(amount or 0):.2f}</AMOUNT>',
        '            </ALLINVENTORYENTRIES.LIST>',
    ]


def build_purchase_xml(vouchers, company_name=""):
    """Build Tally XML for purchase vouchers.
    Each voucher dict: date, invoice_no, supplier, gstin, state, purchase_type,
    mode ('accounting'|'inventory'), items, taxable, total_tax, round_off, grand
    """
    lines = envelope_header()
    if company_name:
        lines.append(f'        <STATICVARIABLES><SVCURRENTCOMPANY>{escape_xml(company_name)}</SVCURRENTCOMPANY></STATICVARIABLES>')
    for v in vouchers:
        lines += voucher_open(
            vch_type="Purchase",
            vch_date=v.get("date", ""),
            ref=v.get("invoice_no", ""),
            party_ledger=v.get("supplier", ""),
        )
        if v.get("gstin"):
            lines.append(f'            <PARTYGSTIN>{escape_xml(v["gstin"])}</PARTYGSTIN>')

        if v.get("mode") == "accounting":
            lines.append('            <ALLLEDGERENTRIES.LIST>')
            for it in v.get("items", []):
                taxable = float(it.get("taxable_amount", 0) or 0)
                gst = float(it.get("gst", 0) or 0)
                cgst = (taxable * gst) / 200 if v.get("purchase_type") == "local" else 0
                sgst = (taxable * gst) / 200 if v.get("purchase_type") == "local" else 0
                igst = (taxable * gst) / 100 if v.get("purchase_type") == "interstate" else 0
                ledger = it.get("ledger_name", "Purchase A/c")
                lines.append('                <ALLLEDGERENTRIES.LIST>')
                lines.append(f'                  <LEDGERNAME>{escape_xml(ledger)}</LEDGERNAME>')
                lines.append('                  <ISDEEDEDPOSITIVE>No</ISDEEDEDPOSITIVE>')
                lines.append(f'                  <AMOUNT>{taxable:.2f}</AMOUNT>')
                lines.append('                </ALLLEDGERENTRIES.LIST>')
            if v.get("purchase_type") == "local":
                lines += ledger_entry("CGST Output", v.get("cgst", 0))
                lines += ledger_entry("SGST Output", v.get("sgst", 0))
            else:
                lines += ledger_entry("IGST Output", v.get("igst", 0))
        else:
            lines.append('            <ALLINVENTORYENTRIES.LIST>')
            for it in v.get("items", []):
                qty = float(it.get("qty", 0) or 0)
                rate = float(it.get("rate", 0) or 0)
                amount = qty * rate
                lines += inventory_entry(
                    it.get("item_name", "Stock Item"),
                    it.get("unit", "Pcs"),
                    qty,
                    rate,
                    amount,
                )
            lines.append('            </ALLINVENTORYENTRIES.LIST>')

        lines += voucher_close()
    lines += envelope_footer()
    return "\n".join(lines)


def build_sale_xml(vouchers, company_name=""):
    """Build Tally XML for sale vouchers.
    Each voucher dict: date, voucher_no, party, mode, items, taxable, cgst, sgst, round_off, grand
    """
    lines = envelope_header()
    if company_name:
        lines.append(f'        <STATICVARIABLES><SVCURRENTCOMPANY>{escape_xml(company_name)}</SVCURRENTCOMPANY></STATICVARIABLES>')
    for v in vouchers:
        lines += voucher_open(
            vch_type="Sales",
            vch_date=v.get("date", ""),
            ref=v.get("voucher_no", ""),
            party_ledger=v.get("party", ""),
        )
        if v.get("mode") == "accounting":
            lines.append('            <ALLLEDGERENTRIES.LIST>')
            lines.append(f'              <LEDGERNAME>{escape_xml(v.get("party", ""))}</LEDGERNAME>')
            lines.append('              <ISDEEDEDPOSITIVE>Yes</ISDEEDEDPOSITIVE>')
            lines.append(f'              <AMOUNT>{float(v.get("grand", 0)):.2f}</AMOUNT>')
            lines.append('            </ALLLEDGERENTRIES.LIST>')
            for it in v.get("items", []):
                lines.append('            <ALLLEDGERENTRIES.LIST>')
                lines.append(f'              <LEDGERNAME>{escape_xml(it.get("ledger_name", "Sales A/c"))}</LEDGERNAME>')
                lines.append('              <ISDEEDEDPOSITIVE>No</ISDEEDEDPOSITIVE>')
                lines.append(f'              <AMOUNT>{float(it.get("taxable_amount", 0)):.2f}</AMOUNT>')
                lines.append('            </ALLLEDGERENTRIES.LIST>')
            lines += ledger_entry("CGST Output", v.get("cgst", 0))
            lines += ledger_entry("SGST Output", v.get("sgst", 0))
        else:
            lines.append('            <ALLINVENTORYENTRIES.LIST>')
            for it in v.get("items", []):
                qty = float(it.get("qty", 0) or 0)
                rate = float(it.get("rate", 0) or 0)
                amount = qty * rate
                lines += inventory_entry(
                    it.get("item_name", "Stock Item"),
                    it.get("unit", "Pcs"),
                    qty,
                    rate,
                    amount,
                )
            lines.append('            </ALLINVENTORYENTRIES.LIST>')
            lines.append('            <ALLLEDGERENTRIES.LIST>')
            lines.append(f'              <LEDGERNAME>{escape_xml(v.get("party", ""))}</LEDGERNAME>')
            lines.append('              <ISDEEDEDPOSITIVE>Yes</ISDEEDEDPOSITIVE>')
            lines.append(f'              <AMOUNT>{float(v.get("grand", 0)):.2f}</AMOUNT>')
            lines.append('            </ALLLEDGERENTRIES.LIST>')

        lines += voucher_close()
    lines += envelope_footer()
    return "\n".join(lines)


def build_bank_xml(vouchers, bank_ledger="Bank A/c"):
    """Build Tally XML for bank receipt/payment/contra vouchers.
    Each voucher dict: date, narration, voucher_type ('Receipt'|'Payment'|'Contra'),
    party_ledger, amount
    """
    lines = envelope_header()
    for v in vouchers:
        lines += voucher_open(
            vch_type=v.get("voucher_type", "Receipt"),
            vch_date=v.get("date", ""),
            ref=v.get("narration", ""),
            party_ledger=v.get("party_ledger", ""),
        )
        amt = float(v.get("amount", 0) or 0)
        vtype = v.get("voucher_type", "Receipt")
        party = v.get("party_ledger", "")

        if vtype == "Receipt":
            lines += ledger_entry(bank_ledger, amt, is_deemed_positive="Yes")
            lines += ledger_entry(party, amt, is_deemed_positive="No")
        elif vtype == "Payment":
            lines += ledger_entry(party, amt, is_deemed_positive="Yes")
            lines += ledger_entry(bank_ledger, amt, is_deemed_positive="No")
        else:  # Contra
            lines += ledger_entry(party, amt, is_deemed_positive="Yes")
            lines += ledger_entry(bank_ledger, amt, is_deemed_positive="No")

        lines += voucher_close()
    lines += envelope_footer()
    return "\n".join(lines)
