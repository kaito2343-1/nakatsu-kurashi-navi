// 日本時間で表示する。祝日・休日は内閣府の公表分のみ。
// https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html
(function () {
  "use strict";
  const holidays = {
    2026: new Set([101,112,211,223,320,429,503,504,505,506,720,811,921,922,923,1012,1103,1123]),
    2027: new Set([101,111,211,223,321,322,429,503,504,505,719,811,920,923,1011,1103,1123])
  };
  const keyOf = day => (day.getUTCMonth() + 1) * 100 + day.getUTCDate();
  function holiday(day) {
    return holidays[day.getUTCFullYear()]?.has(keyOf(day));
  }
  const closed = (label = "定休日") => ({state: "closed", label});
  const open = (label = "営業時間内（目安）") => ({state: "open", label});
  const unknown = {state: "unknown", label: "営業日を要確認"};
  const outside = closed("営業時間外（目安）");
  const final = closed("本日の受付終了");
  const publicClosed = closed("休館日");

  function special(place, day) {
    if (!place.special || place.ownerHours || !Number.isFinite(day.getTime())) return null;
    const slot = place.special.days[day.toISOString().slice(0,10)];
    if (!slot || slot === "regular") return null;
    const minute = day.getUTCHours()*60 + day.getUTCMinutes();
    if (slot === "garden")
      return {...closed("館内休館"), hours:"庭園は無料開放"};
    if (slot === "bothClosed")
      return {...closed("物産館・レストラン休業"), hours:"物産館・レストランともに休み"};
    if (slot === "shopOnly") {
      const status = minute>=540 && minute<1020 ? open("物産館の営業時間内（目安）") : outside;
      return {...status, hours:"物産館 9:00〜17:00（通常）／レストラン休業"};
    }
    if (slot === "break") {
      const status = minute < 630 || minute >= 1260 ? outside :
        minute >= 900 && minute < 1020 ? closed("中休み") :
        minute >= 870 && minute < 900 || minute >= 1230 ? closed("注文受付終了") : open();
      return {...status,hours:"10:30〜15:00／17:00〜21:00（昼の注文は14:30まで）"};
    }
    if (slot === "tail" || slot === "overnight") {
      const previous = new Date(day.getTime()-86400000).toISOString().slice(0,10);
      if (minute < 60 && place.special.days[previous] === "overnight")
        return {...open(),hours:"前日分は1:00まで"};
      if (slot === "tail" || minute < 60) return null;
      return {...(minute >= 900 ? open() : outside),hours:"15:00〜翌1:00"};
    }
    if (slot === "check") return {state:"unknown",label:"特別営業時間を要確認",hours:"時間要確認"};
    if (slot === "until20") return {...(minute >= 1200 ? outside : unknown),hours:"20:00閉店（開店時刻未確認）"};
    if (place.special.entryBefore && slot.length && minute >= slot[1]-place.special.entryBefore && minute < slot[1])
      return {...closed("本日の最終入店終了"),hours:place.special.summary};
    if (!slot.length) return {...closed("年末年始休業"), hours:"本日休み"};
    const [from,to,last] = slot;
    const clock = n => Math.floor(n/60)+":"+String(n%60).padStart(2,"0");
    const minutes = day.getUTCHours()*60 + day.getUTCMinutes();
    const status = minutes < from || minutes >= to ? outside :
      minutes >= (last ?? to) ? final : open(last ? "温泉受付中（目安）" : "特別営業時間内（目安）");
    return {...status, hours:(last ? "温泉 " : "")+clock(from)+"〜"+clock(to)+
      (last ? "（最終受付"+clock(last)+"）" : "")};
  }

  function evaluate(place, day) {
    const notice = place.temporaryNotice;
    if (notice && Number.isFinite(day.getTime())) {
      const date = day.toISOString().slice(0,10);
      if (date >= notice.start && (!notice.end || date <= notice.end))
        return {...closed("休業中"), hours:notice.summary, suspended:true};
    }
    const override = special(place, day);
    if (override) return override;
    const schedule = place.calendar;
    // オーナーが案内を変更した場合は、古い時間帯や休業日を適用しない。
    if (!schedule || schedule.hours !== place.hours || schedule.closed !== place.closed) return null;
    const {rule} = schedule;
    const key = keyOf(day);
    const date = day.getUTCFullYear() * 10000 + key;
    const weekday = day.getUTCDay();
    const weekend = weekday === 6 || weekday === 0;
    const minutes = day.getUTCHours() * 60 + day.getUTCMinutes();
    const isHoliday = holiday(day);
    const next = new Date(day.getTime() + 86400000);
    const winter = key >= 1229 || key <= 103;
    const newYear = key === 1231 || key <= 103;
    const week = Math.ceil(day.getUTCDate() / 7);
    const between = (from, to) => from <= minutes && minutes < to;
    const during = (from, to) => between(from, to) ? open() : outside;
    function shiftedDay(off) {
      if (weekday === off) return isHoliday === undefined ? null : !isHoliday;
      if (weekday === off + 1) return holiday(new Date(day.getTime() - 86400000)) ?? null;
      return false;
    }

    if (date >= 20261228 && date <= 20270104 && [2072,2074,2075].includes(place.id)) return publicClosed;
    if (date >= 20261229 && date <= 20270103) {
      if ([6192,6215].includes(place.id) || (place.id === 6185 && key === 101)) return closed("年末年始休業");
      if (place.id === 6218) return during(key === 101 ? 540 : 600, key === 1231 ? 1200 : 1260);
      if (place.id === 2061 && newYear) return key === 1231 ? during(480,1020) : during(540,1080);
      if (rule === "autobacs" && newYear) {
        if (key === 101 || key === 102) return closed("年始休業");
        return during(600,key === 1231 ? 1080 : 1170);
      }
      if (rule === "sushiro") {
        const last = key === 1231 ? 1185 : key === 101 ? 1245 : 1350;
        if (between(last,last + (last === 1350 ? 30 : 15))) return final;
        return during(key === 101 ? 720 : date <= 20261230 ? 630 : 660,last);
      }
    }
    switch (rule) {
      case "manual20": return unknown;
      case "routine20": return winter ? unknown : null;
      case "branch20":
        if (winter || key === 104 || weekday === 2 ||
            (weekday === 5 && new Date(day.getTime()+604800000).getUTCMonth() !== day.getUTCMonth())) return publicClosed;
        return during(600,1080);
      case "mallCheck": return unknown;
      case "mallStandard": return winter ? unknown : null;
      case "cinema":
        if (date === 20261231) return during(480, 1200);
        if (date >= 20270101 && date <= 20270107) return during(480, 1350);
        return newYear ? unknown : null;
      case "aeonSpecial":
        if (date === 20261231) return during(600, 1200);
        if (date === 20270101) return during(540, 1260);
        return newYear ? unknown : null;
      case "roadShop":
        return newYear ? unknown : between(540, 1020) ? open("販売所の営業時間内（目安）") : outside;
      case "komeda":
        if (date === 20261231) return during(420,1080);
        if (date >= 20270101 && date <= 20270103) return during(420,1380);
        return newYear ? unknown : null;
      case "sushiro":
        if (newYear || (!weekend && isHoliday === undefined)) return unknown;
        if (between(1350,1380)) return final;
        return during(weekend || isHoliday ? 630 : 660,1350);
      case "retail":
        return newYear ? unknown : null;
      case "yamada":
        if (date === 20261231) return during(600, 1140);
        if (date === 20270101) return closed("年始休業");
        if (date === 20270102) return null;
        return newYear ? unknown : null;
      case "avail":
        if (date === 20261231) return during(600, 1080);
        if (date === 20270101) return during(660, 1080);
        return newYear ? unknown : null;
      case "geo":
        if (date === 20261231) return during(540, 1380);
        return newYear && (date < 20261231 || date > 20270103) ? unknown : null;
      case "mochikichi":
        if (!newYear) return null;
        if (date < 20261231 || date > 20270103) return unknown;
        return key === 101 || key === 102 ? closed("年始休業") : during(570, 1020);
      case "autobacs":
        if (winter || (isHoliday === undefined && weekday !== 0 && between(1140,1170))) return unknown;
        return during(600, weekday === 0 || isHoliday ? 1140 : 1170);
      case "culture":
        if (winter || (weekday === 3 && week === 2)) return publicClosed;
        return during(540, 1320);
      case "roadside":
        if (newYear) return unknown;
        return between(540, key >= 1101 || key < 301 ? 1080 : 1140)
          ? open("直売所の営業時間内（目安）") : closed("直売所の営業時間外");
      case "souvenir":
        if (key <= 103) return closed("年始休業");
        return between(540, 1020) ? open("土産店の営業時間内（目安）") : closed("土産店の営業時間外");
      case "cycle": {
        // 水曜から祝日が続く場合、次の平日まで休館日を繰り延べる。
        if (winter) return publicClosed;
        if (isHoliday === undefined) return unknown;
        if ((key >= 1201 || key < 301) && weekday === 2) return isHoliday ? unknown : publicClosed;
        if (!isHoliday && !weekend) {
          const first = (weekday + 4) % 7;
          let off = true;
          for (let i = first; i > 0; i--) {
            const d = new Date(day.getTime() - i * 86400000);
            if (![0,6].includes(d.getUTCDay()) && !holiday(d)) off = false;
          }
          if (off) return publicClosed;
        }
        return during(510, 1020);
      }
      case "momiji": {
        if (date > 20270331) return closed("閉館");
        if (key === 1231 || key === 101) return publicClosed;
        const off = shiftedDay(3);
        if (off === null) return unknown;
        if (date !== 20270331 && off) return publicClosed;
        if (between(1080, 1110)) return final;
        return during(660, 1080);
      }
      case "yamakuni":
        if (weekday === 2 && (week === 1 || week === 3)) return publicClosed;
        if (between(1230, 1260)) return final;
        return between(630,1230) ? open("温泉の受付時間内（目安）") : outside;
      case "municipal":
        if (winter || weekend || isHoliday) return closed("閉庁日");
        if (isHoliday === undefined) return unknown;
        return between(510, 1035) ? open("開庁時間内（目安）") : closed("開庁時間外");
      case "library": {
        const inWeek = new Date(day.getTime() + 7 * 86400000);
        if (winter || key === 104 || key === 401 || weekday === 2 ||
            (weekday === 5 && day.getUTCMonth() !== inWeek.getUTCMonth())) return publicClosed;
        if (key >= 1208 && key <= 1218 && !weekend) return unknown;
        return between(540, 1140) ? open("開館時間内（目安）") : closed("開館時間外");
      }
      case "castle":
      case "fukuzawa":
      case "museumMonday":
      case "museumTuesday":
        if (rule === "fukuzawa" && key === 1231) return publicClosed;
        if (rule.startsWith("museum")) {
          if (winter) return publicClosed;
          const off = shiftedDay(rule === "museumMonday" ? 1 : 2);
          if (off === null) return unknown;
          if (off) return publicClosed;
        }
        if (between(990, 1020)) return closed("入館受付終了");
        return between(540, 990) ? open("入館時間内（目安）") : closed("開館時間外");
      case "shiftMonday": {
        const off = shiftedDay(1);
        if (off === null) return unknown;
        return off ? closed() : during(660, 1140);
      }
      case "takeout":
        if (weekday === 3) return closed();
        if (between(660, 840)) return open("店内・持ち帰り（目安）");
        return between(600, 1170) ? open("持ち帰りのみ（目安）") : outside;
      case "karaichi":
        if (weekday !== 0 && isHoliday === undefined && between(1140, 1170)) return unknown;
        return during(660, weekday === 0 || isHoliday ? 1140 : 1170);
      case "newYear":
        return key === 101 ? closed() : null;
      case "fujiya": {
        if (holiday(day) === undefined) return unknown;
        if (key === 101 || (weekday === 1 && !isHoliday) ||
            (weekday === 2 && holiday(new Date(day.getTime()-86400000)))) return closed();
        return during(630,place.id === 26001 ? 1140 : 1170);
      }
      case "raffine": {
        if (winter || (!weekend && isHoliday === undefined)) return unknown;
        const end = weekend || isHoliday ? 1200 : 1170;
        return between(end - 30, end) ? final : during(600, end);
      }
      case "last30": {
        const [from, to] = place.hours.split("〜").map(s => {
          const [h, m] = s.split(":").map(Number);
          return h * 60 + m;
        });
        if (!Number.isFinite(from + to) || from >= to) return unknown;
        return between(to - 30, to) ? final : during(from, to);
      }
      case "kitaro": {
        if (weekday === 1) return closed();
        const end = weekday === 0 ? 1260 : 1290;
        if (between(810,840)) return closed("昼の受付終了");
        if (between(end - 30, end)) return final;
        return between(660,810) || between(1020,end - 30) ? open() : outside;
      }
      case "hinode":
        if (winter || (key >= 429 && key <= 505) || (key >= 813 && key <= 816)) return unknown;
        if (weekday === 0) return closed();
        if (between(720,900) || between(1080,1320)) return open();
        if (!between(1320,1380)) return outside;
        if (weekday >= 5 || isHoliday || holiday(next)) return open();
        return isHoliday === undefined || holiday(next) === undefined ? unknown : outside;
      case "marugame": {
        if (date === 20261231) return { ...unknown, label: "大晦日の営業を要確認" };
        const special = date === 20261224;
        const end = special ? 930 : 1260;
        const start = weekday >= 1 && weekday <= 4 ? 630 : 660;
        if (between(end - 30, end)) return closed(special ? "本日15:00受付終了" : "本日の受付終了");
        if (special && minutes >= end) return closed("本日15:30閉店");
        if (day.getUTCDate() === 1 && between(600, start)) return unknown;
        return during(start, end);
      }
      case "dondon":
        if (key === 101) return closed();
        if (between(1320,1380)) return final;
        if (!between(690,1320)) return outside;
        if (between(855,1020) && !weekend) {
          if (isHoliday === undefined) return unknown;
          if (!isHoliday) return closed("夜は17:00から");
        }
        return open();
      case "qb":
        if (date >= 20270101 && date <= 20270103) return closed("年始休業");
        if (date === 20261231 && minutes >= 1080) return closed("本日18:00閉店");
        return null;
      default:
        return null;
    }
  }
  window.nakatsuHours = {evaluate, holiday};
})();
