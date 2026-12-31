"""Enrich Cloudflare's public pages using existing, visible, reviewed facts."""
from datetime import date
from html import escape
import json
import re

from build_places import SHOP_CATEGORIES

# Several of the search filters mix unrelated kinds of shops. Use broad schema
# types there, and reserve narrower subtypes for known groups or individual IDs.
CATEGORIES = {
    "ファッション": "Store", "雑貨・買い物": "Store", "スーパー・コンビニ": "Store",
    "ペット用品": "PetStore", "居酒屋・夜ご飯": "Restaurant", "飲食店": "FoodEstablishment",
    "カフェ・喫茶店": "FoodEstablishment", "定食・ランチ": "FoodEstablishment",
    "弁当・惣菜": "FoodEstablishment", "焼肉・寿司": "Restaurant", "ラーメン": "Restaurant",
    "肉料理・ランチ": "Restaurant", "からあげ": "FoodEstablishment", "パン屋": "Bakery"
}
SPECIFIC = {
    20: "ShoppingCenter", 21: "ShoppingCenter",
    **dict.fromkeys((2031, 2034, 2036, 3063), "GroceryStore"),
    **dict.fromkeys((601, 605, 612, 6003), "CafeOrCoffeeShop"),
    **dict.fromkeys((709, 2010, 2009, 2007, 2008, 2002, 2003, 2004, 2005, 2006, 2011), "Restaurant"),
    **dict.fromkeys((2025, 2026, 2028), "FastFoodRestaurant"),
}
WEEK = ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")


def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")


def regular_hours(row, html):
    """Never turn a missing rest day, exception or department into daily hours."""
    hours, closed = row.get("hours"), row.get("closed")
    if not hours or not closed or row.get("special") or row.get("temporaryNotice"):
        return
    if any(f"<dd>{escape(v)}</dd>" not in html for v in (hours, closed)):
        return
    if re.search(r"臨時|年末年始|元日|\d+月\d+日|祝日", row.get("memo", "")):
        return
    if closed in ("年中無休", "なし"):
        days = list(WEEK)
    elif re.fullmatch("[月火水木金土日]曜日", closed):
        days = list(WEEK)
        days.pop("月火水木金土日".index(closed[0]))
    else:
        return
    if hours == "24時間":
        start, end = "00:00", "23:59"
    elif re.fullmatch(r"(?:[01]?\d|2[0-3]):[0-5]\d〜(?:[01]?\d|2[0-3]):[0-5]\d", hours):
        start, end = (t.zfill(5) for t in hours.split("〜"))
        if start >= end:
            return
    else:
        return
    return {"@type": "OpeningHoursSpecification", "dayOfWeek": ["https://schema.org/" + d for d in days],
            "opens": start, "closes": end}


def place_data(html, row, url):
    if not row.get("reviewed"):
        raise ValueError("Missing review for " + url)
    block = re.search(r'<script type="application/ld\+json">(.*?)</script>', html, re.S)
    data = json.loads(block[1])
    if (data.get("url") != url or data.get("name") != row["name"]
            or "<h1>" + escape(row["name"]) + "</h1>" not in html):
        raise ValueError("Listing mismatch at " + url)
    data["@id"] = url + "#place"
    page = {"@type": "WebPage", "@id": url, "inLanguage": "ja"}
    source = row.get("officialUrl", "")
    if source.startswith("https://") and f'href="{escape(source)}"' in html:
        page["citation"] = source
    if f'class="note">{row["updatedAt"]} 確認' in html:
        page["lastReviewed"] = date.fromisoformat(row["updatedAt"].replace("/", "-")).isoformat()
    data["mainEntityOfPage"] = page
    if row["category"] in SHOP_CATEGORIES or row["id"] in SPECIFIC:
        if not row.get("temporaryNotice") and data["address"].get("streetAddress"):
            data["@type"] = SPECIFIC.get(row["id"], CATEGORIES.get(row["category"], "LocalBusiness"))
            hours = regular_hours(row, html)
            if hours:
                data["openingHoursSpecification"] = hours
            instagram = row.get("instagram", "")
            if (row.get("instagramChecked") and f'href="{escape(instagram)}"' in html
                    and re.fullmatch(r"https://(?:www\.)?instagram\.com/[\w.]+/?", instagram)):
                data["sameAs"] = [instagram]
    return html[:block.start(1)] + encode(data) + html[block.end(1):]
