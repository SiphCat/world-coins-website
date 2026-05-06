#!/usr/bin/env python3
"""
Scan us-coins-master-database.md and emit us-mintage-catalog.js (window.US_MINTAGE_CATALOG).
Maps markdown tables to denomination design keys used in app.js US_DENOMINATIONS.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_PATH = ROOT / "us-mintage-catalog.js"


def slice_between(md: str, start: str, end: str) -> str:
    a = md.find(start)
    if a < 0:
        raise SystemExit(f"missing start anchor: {start[:40]}")
    b = md.find(end, a + len(start))
    if b < 0:
        raise SystemExit(f"missing end anchor after {start[:30]}")
    return md[a:b]


def strip_md(s: str) -> str:
    return re.sub(r"\*+", "", s).strip()


def parse_issue_to_row(issue: str, mintage_disp: str):
    """Return {date, mintMark, mintage} for catalog rows."""
    issue = strip_md(issue)
    mintage_disp = strip_md(mintage_disp)
    low = mintage_disp.lower()
    if not issue or issue.lower() == "date":
        return None
    if low in ("included", "included above", "—", "-", ""):
        return None

    mint = "P"
    date_label = issue

    m_steel = re.match(r"^(\d{4})\s*\(\s*Steel\s*\)$", issue, re.I)
    if m_steel:
        return {"date": m_steel.group(1), "mintMark": "P", "mintage": mintage_disp}

    m_dsteel = re.match(r"^\*{0,2}(\d{4})-([SD])\s*\(\s*Steel\s*\)\*{0,2}$", issue, re.I)
    if m_dsteel:
        return {"date": m_dsteel.group(1), "mintMark": m_dsteel.group(2).upper(), "mintage": mintage_disp}

    m_dm = re.match(r"^(\d{4})-([SD])\b(.*)$", issue)
    if m_dm:
        date_label = issue.strip()
        mint = m_dm.group(2).upper()
        y = m_dm.group(1)
        rest = m_dm.group(3).strip()
        if rest:
            date_label = f"{y}-{mint} {rest}".strip()
        else:
            date_label = y
        return {"date": date_label, "mintMark": mint, "mintage": mintage_disp}

    m_pwartime = re.match(r"^(\d{4})-P\s+(.+)$", issue, re.I)
    if m_pwartime:
        return {"date": issue.strip(), "mintMark": "P", "mintage": mintage_disp}

    m_y = re.match(r"^(\d{4})\s*$", issue)
    if m_y:
        return {"date": issue.strip(), "mintMark": "P", "mintage": mintage_disp}

    return {"date": date_label, "mintMark": mint, "mintage": mintage_disp}


def parse_two_pair_table(section: str) -> list[dict]:
    """| Issue | Mintage | Issue | Mintage |"""
    rows_out: list[dict] = []
    for line in section.splitlines():
        line = line.strip()
        if not line.startswith("|"):
            continue
        cells = [strip_md(c) for c in line.strip("|").split("|")]
        if len(cells) < 2:
            continue
        if re.match(r"^-+$", cells[0].replace(" ", "")) or cells[0].lower() == "issue":
            continue
        if len(cells) >= 4:
            r1 = parse_issue_to_row(cells[0], cells[1])
            r2 = parse_issue_to_row(cells[2], cells[3])
            if r1:
                rows_out.append(r1)
            if r2:
                rows_out.append(r2)
        elif len(cells) >= 2:
            r = parse_issue_to_row(cells[0], cells[1])
            if r:
                rows_out.append(r)
    return rows_out


def parse_simple_pm_table(section: str) -> list[dict]:
    """| Date | Mintage | ... | often Philadelphia."""
    rows_out: list[dict] = []
    for line in section.splitlines():
        line = line.strip()
        if not line.startswith("|"):
            continue
        cells = [strip_md(c) for c in line.strip("|").split("|")]
        if len(cells) < 2:
            continue
        h = cells[0].lower()
        if h in ("date", "------") or re.match(r"^-+$", cells[0].replace(" ", "")):
            continue
        date_raw = cells[0]
        mintage_cell = cells[1]
        notes = cells[2] if len(cells) > 2 else ""
        if date_raw.lower().startswith("1793 chain"):
            pass
        rows_out.append({"date": date_raw, "mintMark": "P", "mintage": mintage_cell})
    return rows_out


def extract_first_pipe_table(block: str) -> str:
    lines_out: list[str] = []
    started = False
    for line in block.splitlines():
        if line.strip().startswith("|"):
            started = True
            lines_out.append(line)
        elif started:
            break
    return "\n".join(lines_out)


def table_after_heading(section: str, heading_substring: str) -> list[dict]:
    idx = section.find(heading_substring)
    if idx < 0:
        return []
    tbl = extract_first_pipe_table(section[idx:])
    return parse_simple_pm_table(tbl)


def dedupe_rows(rows: list[dict]) -> list[dict]:
    seen = set()
    out = []
    for r in rows:
        k = (r.get("date"), r.get("mintMark"), r.get("mintage"))
        if k in seen:
            continue
        seen.add(k)
        out.append(r)
    return out


def merge_series_tables(section: str, series_pat: list[str]) -> list[dict]:
    rows: list[dict] = []
    for pat in series_pat:
        m = re.search(pat, section, re.M)
        if not m:
            continue
        chunk = section[m.start() : m.start() + 8000]
        # table ends at blank line after pipe rows
        tbl_lines = []
        for ln in chunk.splitlines():
            if ln.startswith("|"):
                tbl_lines.append(ln)
            elif tbl_lines and ln.strip() == "":
                break
        rows.extend(parse_simple_pm_table("\n".join(tbl_lines)))
    return rows


def parse_barber_style_triples(section: str) -> list[dict]:
    """| Date | Mintage | Date | Mintage | Date | Mintage |"""
    rows_out: list[dict] = []
    for line in section.splitlines():
        line = line.strip()
        if not line.startswith("|"):
            continue
        cells = [strip_md(c) for c in line.strip("|").split("|")]
        if len(cells) < 2:
            continue
        if cells[0].lower() == "date" or re.match(r"^-+$", cells[0].replace(" ", "")):
            continue
        for off in (0, 2, 4):
            if off + 1 >= len(cells):
                break
            d, mint_v = cells[off], cells[off + 1]
            if not d.strip():
                continue
            r = parse_issue_to_row(d, mint_v)
            if r:
                rows_out.append(r)
            elif d and mint_v:
                rows_out.append({"date": d, "mintMark": "P", "mintage": mint_v})
    return rows_out


def parse_washington_silver_pd(section: str) -> list[dict]:
    """| Date | P Mintage | D Mintage | S Mintage |"""
    rows_out: list[dict] = []
    for line in section.splitlines():
        line = line.strip()
        if not line.startswith("|"):
            continue
        cells = [strip_md(c) for c in line.strip("|").split("|")]
        if len(cells) < 3:
            continue
        if cells[0].lower() == "date":
            continue
        date_raw = cells[0]
        if date_raw.startswith("|"):
            continue
        marks = [("P", cells[1]), ("D", cells[2])]
        if len(cells) >= 4:
            marks.append(("S", cells[3]))
        for mk, val in marks:
            v = val.strip()
            if not v or v == "—" or v.lower() == "subset":
                continue
            rows_out.append({"date": date_raw, "mintMark": mk, "mintage": v})
    return rows_out


def parse_franklin_half(section: str) -> list[dict]:
    """| Date | P | D | S | Proof | — circulation P/D/S only (Proof column omitted here)."""
    rows_out: list[dict] = []
    for line in section.splitlines():
        line = line.strip()
        if not line.startswith("|"):
            continue
        cells = [strip_md(c) for c in line.strip("|").split("|")]
        if len(cells) < 4 or cells[0].lower() == "date":
            continue
        date_raw = cells[0]
        for mk, val in (("P", cells[1]), ("D", cells[2]), ("S", cells[3])):
            v = val.strip()
            if not v or v == "—":
                continue
            rows_out.append({"date": date_raw, "mintMark": mk, "mintage": v})
    return rows_out


def parse_kennedy_half(section: str) -> list[dict]:
    """| Date | P Mintage | D Mintage | S Mintage | Notes |"""
    rows_out: list[dict] = []
    for line in section.splitlines():
        line = line.strip()
        if not line.startswith("|"):
            continue
        cells = [strip_md(c) for c in line.strip("|").split("|")]
        if len(cells) < 4 or cells[0].lower() == "date":
            continue
        d = cells[0]
        for mk, idx in (("P", 1), ("D", 2), ("S", 3)):
            if idx < len(cells):
                v = cells[idx].strip()
                if v and v != "—" and v.lower() != "subset":
                    rows_out.append({"date": d, "mintMark": mk, "mintage": v})
    return rows_out


def parse_eisenhower(section: str) -> list[dict]:
    """| Date | P Mintage | D Mintage | S Proof | S Silver Unc. |"""
    rows_out: list[dict] = []
    for line in section.splitlines():
        line = line.strip()
        if not line.startswith("|"):
            continue
        cells = [strip_md(c) for c in line.strip("|").split("|")]
        if len(cells) < 5 or cells[0].lower() == "date":
            continue
        d = cells[0]
        if cells[1].strip().lower() == "subset":
            continue
        for mk, idx, suffix in (
            ("P", 1, ""),
            ("D", 2, ""),
            ("S", 3, " (proof)"),
            ("S", 4, " (silver unc.)"),
        ):
            if idx >= len(cells):
                continue
            v = cells[idx].strip()
            if not v or v == "—" or v.lower() == "subset":
                continue
            rows_out.append({"date": d, "mintMark": mk, "mintage": v + suffix})
    return rows_out


def parse_morgan_peace_block(section: str) -> list[dict]:
    """Triple-column date/mintage table."""
    return parse_barber_style_triples(section)


def main() -> None:
    md_path = ROOT / "us-coins-master-database.md"
    md = md_path.read_text(encoding="utf-8")

    catalog: dict[str, list[dict]] = {}

    # --- Half cent ---
    hc = slice_between(md, "## HALF CENT\n", "## LARGE CENT\n")
    lc_rows = merge_series_tables(hc, [r"### Series 1:[^\n]*", r"### Series 2:[^\n]*"])
    catalog["half-cent|Liberty Cap"] = lc_rows
    catalog["half-cent|Draped Bust"] = table_after_heading(hc, "### Series 3:")
    catalog["half-cent|Classic Head"] = table_after_heading(hc, "### Series 4:")
    catalog["half-cent|Braided Hair"] = table_after_heading(hc, "### Series 5:")

    # --- Large cent (aggregate one design) ---
    lc = slice_between(md, "## LARGE CENT\n", "## FLYING EAGLE CENT\n")
    lc_all: list[dict] = []
    for m in re.finditer(r"\| Date \| Mintage \|", lc):
        chunk = lc[m.start() : m.start() + 12000]
        lc_all.extend(parse_simple_pm_table(extract_first_pipe_table(chunk)))
    catalog["cent|Large Cent Types"] = dedupe_rows(lc_all)

    # Flying eagle + Indian
    fe = slice_between(md, "## FLYING EAGLE CENT\n", "## INDIAN HEAD CENT\n")
    fe_tbl = fe[fe.find("| Date | Mintage |") :]
    catalog["cent|Flying Eagle"] = parse_simple_pm_table(fe_tbl[:4000])

    ih = slice_between(md, "## INDIAN HEAD CENT\n", "## LINCOLN CENT\n")
    ih_tbl = ih[ih.find("| Date | Mintage |") :]
    catalog["cent|Indian Head"] = parse_simple_pm_table(ih_tbl[:12000])

    lc_cent = slice_between(md, "## LINCOLN CENT\n", "## SHIELD NICKEL\n")
    wheat_sub = lc_cent[lc_cent.find("### Lincoln Wheat Cent Complete") :]
    wheat_tbl = wheat_sub[: wheat_sub.find("\n---\n", 200)]
    catalog["cent|Lincoln Wheat"] = parse_two_pair_table(wheat_tbl)

    mem_sub = lc_cent[lc_cent.find("### Lincoln Memorial Cent Mintages") :]
    mem_tbl = mem_sub[: mem_sub.find("\n---\n", 200)]
    catalog["cent|Lincoln Memorial"] = parse_two_pair_table(mem_tbl)

    zinc_sub = lc_cent[lc_cent.find("### Lincoln Copper-Plated Zinc Era") :]
    zinc_tbl = zinc_sub[: zinc_sub.find("\n---\n", 200)]
    rows_z = []
    for line in zinc_tbl.splitlines():
        if not line.startswith("|"):
            continue
        cells = [strip_md(c) for c in line.strip("|").split("|")]
        if len(cells) >= 3 and cells[0].lower() != "issue":
            rz = parse_issue_to_row(cells[0], cells[1])
            if rz:
                rows_z.append(rz)
            else:
                rows_z.append({"date": cells[0], "mintMark": "P", "mintage": cells[1]})
    catalog["cent|Lincoln Memorial"].extend(rows_z)
    catalog["cent|Lincoln Memorial"] = dedupe_rows(catalog["cent|Lincoln Memorial"])
    shield_rows = []
    mem_keep = []
    for r in catalog["cent|Lincoln Memorial"]:
        ym = re.match(r"^(\d{4})", str(r["date"]))
        if ym and int(ym.group(1)) >= 2010:
            shield_rows.append(r)
        else:
            mem_keep.append(r)
    catalog["cent|Lincoln Memorial"] = mem_keep
    catalog["cent|Lincoln Shield"] = dedupe_rows(shield_rows)

    # Proof cents: reuse embedded rows from proof-penny-mintages via catalog empty — filled by app from file OR extract md appendix
    # Lincoln Shield: no complete table in doc — omit

    # Shield nickel
    sn = slice_between(md, "## SHIELD NICKEL\n", "## LIBERTY HEAD NICKEL")
    sn_tbl = sn[sn.find("| Date | Mintage |") :]
    catalog["nickel|Shield Nickel"] = parse_simple_pm_table(sn_tbl[:5000])

    vn = slice_between(md, "## LIBERTY HEAD NICKEL", "## BUFFALO NICKEL")
    vn_tbl = vn[vn.find("| Date | Mintage |") :]
    catalog["nickel|Liberty Head Nickel"] = parse_simple_pm_table(vn_tbl[:8000])

    bf = slice_between(md, "## BUFFALO NICKEL\n", "## JEFFERSON NICKEL\n")
    bf_tbl = bf[bf.find("| Date | Mintage | Date | Mintage |") :]
    catalog["nickel|Buffalo Nickel"] = parse_two_pair_table(bf_tbl[:12000])

    jn = slice_between(md, "## JEFFERSON NICKEL\n", "## BARBER DIME\n")
    jn_tbl = jn[jn.find("| Date | Mintage | Date | Mintage |") :]
    catalog["nickel|Jefferson Nickel"] = parse_two_pair_table(jn_tbl[:25000])

    bd = slice_between(md, "## BARBER DIME\n", "## MERCURY DIME\n")
    bd_tbl = bd[bd.find("| Date | Mintage | Date | Mintage | Date | Mintage |") :]
    catalog["dime|Barber Dime"] = parse_barber_style_triples(bd_tbl[:12000])

    merc = slice_between(md, "## MERCURY DIME\n", "## ROOSEVELT DIME\n")
    merc_tbl = merc[merc.find("| Date | Mintage | Date | Mintage | Date | Mintage |") :]
    catalog["dime|Mercury Dime"] = parse_barber_style_triples(merc_tbl[:12000])

    ros = slice_between(md, "## ROOSEVELT DIME\n", "## BARBER QUARTER\n")
    ros_tbl = ros[ros.find("| Date | Mintage | Notes |") :]
    r_rows = []
    for line in ros_tbl.splitlines():
        if not line.startswith("|"):
            continue
        cells = [strip_md(c) for c in line.strip("|").split("|")]
        if len(cells) >= 3 and cells[0].lower() != "date":
            r_rows.append({"date": cells[0], "mintMark": "P", "mintage": cells[1]})
    catalog["dime|Roosevelt Dime"] = r_rows

    bq = slice_between(md, "## BARBER QUARTER\n", "## STANDING LIBERTY QUARTER\n")
    bq_tbl = bq[bq.find("| Date | Mintage | Date | Mintage |") :]
    catalog["quarter|Barber Quarter"] = parse_two_pair_table(bq_tbl[:12000])

    slq = slice_between(md, "## STANDING LIBERTY QUARTER\n", "## WASHINGTON QUARTER\n")
    slq_tbl = slq[slq.find("| Date | Mintage | Type | Date | Mintage | Type |") :]
    catalog["quarter|Standing Liberty Quarter"] = parse_two_pair_table(slq_tbl[:9000])

    wq = slice_between(md, "## WASHINGTON QUARTER\n", "## BARBER HALF DOLLAR\n")
    wqs = wq[wq.find("### Washington Quarter Silver Era Key Mintages") :]
    catalog["quarter|Washington Quarter"] = parse_washington_silver_pd(wqs[:4000])
    wqc = wq[wq.find("### Washington Quarter Clad Era Key Mintages") :]
    catalog["quarter|Washington Quarter"].extend(parse_washington_silver_pd(wqc[:2500]))

    bh = slice_between(md, "## BARBER HALF DOLLAR\n", "## WALKING LIBERTY HALF DOLLAR\n")
    bh_tbl = bh[bh.find("| Date | Mintage | Date | Mintage |") :]
    catalog["half-dollar|Barber Half Dollar"] = parse_two_pair_table(bh_tbl[:9000])

    wlh = slice_between(md, "## WALKING LIBERTY HALF DOLLAR\n", "## FRANKLIN HALF DOLLAR\n")
    wlh_tbl = wlh[wlh.find("| Date | Mintage | Date | Mintage | Date | Mintage |") :]
    catalog["half-dollar|Walking Liberty Half Dollar"] = parse_barber_style_triples(wlh_tbl[:9000])

    fh = slice_between(md, "## FRANKLIN HALF DOLLAR\n", "## KENNEDY HALF DOLLAR\n")
    fh_tbl = fh[fh.find("| Date | P Mintage | D Mintage | S Mintage | Proof |") :]
    catalog["half-dollar|Franklin Half Dollar"] = parse_franklin_half(extract_first_pipe_table(fh_tbl))

    kh = slice_between(md, "## KENNEDY HALF DOLLAR\n", "## MORGAN DOLLAR\n")
    kh_anchor = "| Date | P Mintage | D Mintage | S Mintage | Notes |"
    kh_tbl = kh[kh.find(kh_anchor) :] if kh_anchor in kh else kh
    catalog["half-dollar|Kennedy Half Dollar"] = parse_kennedy_half(extract_first_pipe_table(kh_tbl))

    mdollar = slice_between(md, "## MORGAN DOLLAR\n", "## PEACE DOLLAR\n")
    md_tbl = mdollar[mdollar.find("| Date | Mintage | Date | Mintage | Date | Mintage |") :]
    mog_rows = parse_barber_style_triples(md_tbl[:25000])
    # Normalize composite dates like "1878 8TF"
    catalog["dollar|Morgan Dollar"] = mog_rows

    pd = slice_between(md, "## PEACE DOLLAR\n", "## EISENHOWER DOLLAR\n")
    pd_tbl = pd[pd.find("| Date | Mintage | Date | Mintage |") :]
    catalog["dollar|Peace Dollar"] = parse_two_pair_table(pd_tbl[:6000])

    ike = slice_between(md, "## EISENHOWER DOLLAR\n", "## SUSAN B. ANTHONY DOLLAR\n")
    ike_anchor = "| Date | P Mintage | D Mintage | S Proof | S Silver Unc. |"
    ike_tbl = ike[ike.find(ike_anchor) :] if ike_anchor in ike else ike
    catalog["dollar|Eisenhower Dollar"] = parse_eisenhower(extract_first_pipe_table(ike_tbl))

    sba = slice_between(md, "## SUSAN B. ANTHONY DOLLAR\n", "## SACAGAWEA / NATIVE AMERICAN DOLLAR\n")
    sba_tbl = sba[sba.find("| Date | P Mintage | D Mintage | S Proof |") :]
    sba_rows = []
    for line in sba_tbl.splitlines():
        if not line.startswith("|"):
            continue
        cells = [strip_md(c) for c in line.strip("|").split("|")]
        if len(cells) < 4 or cells[0].lower().startswith("date"):
            continue
        d = cells[0]
        for mk, idx in (("P", 1), ("D", 2)):
            if idx < len(cells):
                v = cells[idx].strip()
                if v and v != "—":
                    sba_rows.append({"date": d, "mintMark": mk, "mintage": v})
        if len(cells) > 3:
            sp = cells[3].strip()
            if sp and sp != "—":
                sba_rows.append({"date": d, "mintMark": "S", "mintage": sp})
    catalog["dollar|Susan B. Anthony Dollar"] = sba_rows

    sac = slice_between(md, "## SACAGAWEA / NATIVE AMERICAN DOLLAR\n", "## PRESIDENTIAL DOLLAR\n")
    sac_anchor = "| Date | P Mintage | D Mintage | Notes |"
    sac_tbl = sac[sac.find(sac_anchor) :] if sac_anchor in sac else sac
    sac_rows = []
    for line in extract_first_pipe_table(sac_tbl).splitlines():
        if not line.startswith("|"):
            continue
        cells = [strip_md(c) for c in line.strip("|").split("|")]
        if len(cells) < 3 or cells[0].lower() == "date":
            continue
        d = cells[0]
        sac_rows.append({"date": d, "mintMark": "P", "mintage": cells[1]})
        if len(cells) > 2 and cells[2].strip() and cells[2].strip() != "—":
            sac_rows.append({"date": d, "mintMark": "D", "mintage": cells[2]})
    catalog["dollar|Sacagawea/Native American Dollar"] = sac_rows

    # Drop empty catalogs
    catalog = {k: v for k, v in catalog.items() if v}

    preamble = """/**
 * Auto-generated from us-coins-master-database.md — do not edit by hand.
 * Regenerate: python3 scripts/generate-us-mintage-catalog.py
 */
window.US_MINTAGE_CATALOG = """
    OUT_PATH.write_text(preamble + json.dumps(catalog, indent=2, ensure_ascii=False) + ";\n", encoding="utf-8")
    print(f"Wrote {OUT_PATH} with {len(catalog)} design keys, total rows {sum(len(v) for v in catalog.values())}")


if __name__ == "__main__":
    main()
