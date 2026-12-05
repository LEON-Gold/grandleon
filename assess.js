// «ارزیابی» (owner 2026-12-05: «اول وضعیت هر ۸ بعد منو با سؤال‌های تخصصی و حرفه‌ای بررسی کنه، امتیاز بده؛ بعد مربی با
// اون‌ها تصمیم بگیره»). One page per dimension; each answer is turned into 0–1, each dimension into 0–10.
// Where a well-known short instrument exists it is used as published (wording translated):
//   روان   WHO-5 Well-Being Index (WHO), PHQ-2 and GAD-2 (screeners), PSS-4 (Cohen's Perceived Stress Scale, short)
//   بدن    activity as in the IPAQ short form (MET-minutes a week), BMI bands (WHO)
//   کار    UWES-3 (ultra-short Utrecht Work Engagement Scale)
//   روابط  Three-Item Loneliness Scale (Hughes et al., 2004)
//   معنا   Satisfaction With Life Scale (Diener et al., 1985)
// the rest are plain, objective questions (hours, months of savings, …). The screeners are not a diagnosis.
// Data: S.assess = { draft: {answers}, cur: {day, answers, res}, hist: [{day, scores}] }.
import { today } from "./jdate.js?v=30";

const fa = n => Number(n).toLocaleString("fa-IR", { maximumFractionDigits: 1 });
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const O = (...L) => L.map((t, i) => [i, t]);
const AGREE = O("کاملاً مخالفم", "مخالفم", "نه موافق، نه مخالف", "موافقم", "کاملاً موافقم");       // 0–4
const FREQ = O("هرگز", "به‌ندرت", "گاهی", "اغلب", "همیشه");                                           // 0–4
const WHO = [[5, "همیشه"], [4, "بیشتر وقت‌ها"], [3, "بیش از نیمی از وقت‌ها"], [2, "کمتر از نیمی از وقت‌ها"], [1, "گاهی"], [0, "هیچ‌وقت"]];
const PHQ = O("اصلاً", "چند روز", "بیش از نیمی از روزها", "تقریباً هر روز");                         // 0–3
const PSS = O("هرگز", "تقریباً هرگز", "گاهی", "نسبتاً زیاد", "خیلی زیاد");                           // 0–4
const UWES = O("هرگز", "چند بار در سال", "ماهی یک بار یا کمتر", "چند بار در ماه", "هفته‌ای یک بار", "چند بار در هفته", "هر روز"); // 0–6
const SWLS = [[1, "کاملاً مخالفم"], [2, "مخالفم"], [3, "کمی مخالفم"], [4, "نه موافق، نه مخالف"], [5, "کمی موافقم"], [6, "موافقم"], [7, "کاملاً موافقم"]];
const LONE = [[1, "تقریباً هرگز"], [2, "گاهی"], [3, "اغلب"]];
const TEN = Array.from({ length: 11 }, (_, i) => [i, fa(i)]);
const pick = (L, map) => L.map((t, i) => [map[i], t]);           // options whose value is already the 0–1 score

// sections: [key, title, intro, questions]; a question: {id, q, o (options) | n (number: unit, min, max), opt (may skip), w (weight), note}
export const SECTIONS = [
  ["body", "بدن", "خواب، تحرک، تغذیه و چند عدد ساده. جواب‌ها درباره‌ی یک ماه گذشته است.", [
    { id: "b_h", q: "قدت چند سانتی‌متر است؟", n: ["سانتی‌متر", 120, 230] },
    { id: "b_w", q: "وزنت چند کیلو است؟", n: ["کیلو", 35, 250] },
    { id: "b_sh", q: "به‌طور متوسط شبی چند ساعت می‌خوابی؟", n: ["ساعت", 2, 14] },
    { id: "b_sq", q: "کیفیت خوابت را در یک ماه گذشته چطور می‌بینی؟", o: pick(["خیلی خوب", "نسبتاً خوب", "نسبتاً بد", "خیلی بد"], [1, .67, .33, 0]) },
    { id: "b_fr", q: "صبح‌ها سرحال و استراحت‌کرده بیدار می‌شوی؟", o: FREQ },
    { id: "b_vd", q: "در ۷ روز گذشته چند روز ورزش یا فعالیت سنگین داشتی (دویدن، وزنه، فوتبال، شنای تند)؟", o: O(...Array.from({ length: 8 }, (_, i) => fa(i))) },
    { id: "b_vm", q: "در آن روزها معمولاً چند دقیقه؟", n: ["دقیقه", 0, 300], opt: 1 },
    { id: "b_md", q: "چند روز فعالیت متوسط (دوچرخه‌ی آرام، کار بدنی سبک، نرمش)؟", o: O(...Array.from({ length: 8 }, (_, i) => fa(i))) },
    { id: "b_mm", q: "در آن روزها معمولاً چند دقیقه؟", n: ["دقیقه", 0, 300], opt: 1 },
    { id: "b_wd", q: "چند روز دست‌کم ۱۰ دقیقه پشت سر هم پیاده‌روی کردی؟", o: O(...Array.from({ length: 8 }, (_, i) => fa(i))) },
    { id: "b_wm", q: "در آن روزها روی هم چند دقیقه پیاده‌روی؟", n: ["دقیقه", 0, 300], opt: 1 },
    { id: "b_sit", q: "روزی چند ساعت نشسته‌ای (پشت میز، ماشین، مبل)؟", o: pick(["کمتر از ۶", "۶ تا ۸", "۸ تا ۱۰", "بیشتر از ۱۰"], [1, .7, .4, .2]) },
    { id: "b_veg", q: "روزی چند وعده میوه و سبزی می‌خوری؟", o: pick(["۰ تا ۱", "۲ تا ۳", "۴", "۵ یا بیشتر"], [.1, .5, .8, 1]) },
    { id: "b_sug", q: "نوشابه، آبمیوه‌ی صنعتی یا شیرینی چند وقت یک بار؟", o: pick(["هر روز", "چند بار در هفته", "هفته‌ای یک بار", "به‌ندرت"], [.1, .4, .7, 1]) },
    { id: "b_fast", q: "فست‌فود یا غذای سرخ‌کردنی چند وقت یک بار؟", o: pick(["هر روز", "چند بار در هفته", "هفته‌ای یک بار", "به‌ندرت"], [.1, .4, .7, 1]) },
    { id: "b_meal", q: "وعده‌هایت منظم و سر وقت است؟", o: FREQ },
    { id: "b_en", q: "انرژی روزانه‌ات از ۰ تا ۱۰ چقدر است؟", o: TEN },
    { id: "b_smk", q: "سیگار یا قلیان می‌کشی؟", o: pick(["نه", "گاهی", "هر روز"], [1, .5, .1]) },
    { id: "b_chk", q: "آخرین چکاپ کامل پزشکی (آزمایش خون، فشار) کی بود؟", o: pick(["کمتر از یک سال پیش", "یک تا دو سال پیش", "بیشتر از دو سال", "هیچ‌وقت"], [1, .7, .4, .2]) },
  ]],
  ["mind", "ذهن", "یادگیری، خواندن و تمرکز.", [
    { id: "m_read", q: "در هفته چقدر کتاب می‌خوانی (کاغذی، الکترونیک یا صوتی)؟", o: pick(["اصلاً", "کمتر از نیم ساعت", "نیم تا ۲ ساعت", "۲ تا ۵ ساعت", "بیشتر از ۵ ساعت"], [0, .3, .6, .85, 1]), w: 1.5 },
    { id: "m_books", q: "در ۱۲ ماه گذشته چند کتاب را تمام کردی؟", o: pick(["هیچ", "۱ تا ۲", "۳ تا ۵", "۶ تا ۱۱", "۱۲ یا بیشتر"], [0, .35, .65, .85, 1]) },
    { id: "m_learn", q: "در هفته چند ساعت آگاهانه چیزی یاد می‌گیری (دوره، کلاس، تمرین مهارت)؟", o: pick(["هیچ", "کمتر از ۱", "۱ تا ۳", "۳ تا ۶", "بیشتر از ۶"], [0, .3, .6, .85, 1]), w: 1.5 },
    { id: "m_focus", q: "چند دقیقه می‌توانی بدون سر زدن به گوشی روی یک کار فکری بمانی؟", o: pick(["کمتر از ۱۰", "۱۰ تا ۲۵", "۲۵ تا ۵۰", "۵۰ تا ۹۰", "بیشتر از ۹۰"], [.1, .35, .65, .85, 1]), w: 1.5 },
    { id: "m_scr", q: "روزی چند ساعت گوشی و شبکه‌های اجتماعی برای سرگرمی؟", o: pick(["کمتر از ۱", "۱ تا ۲", "۲ تا ۴", "۴ تا ۶", "بیشتر از ۶"], [1, .8, .5, .3, .1]) },
    { id: "m_new", q: "در سه ماه گذشته مهارت تازه‌ای شروع کرده‌ای که رویش تمرین کنی؟", o: pick(["بله", "نه"], [1, .3]), w: .5 },
    { id: "m_cur", q: "وقتی چیزی را نمی‌فهمم، دنبالش می‌روم تا یاد بگیرم.", o: AGREE, w: .5 },
    { id: "m_plan", q: "برای یادگیری‌ام در سال آینده برنامه‌ی مشخص دارم.", o: AGREE, w: .5 },
    { id: "m_crt", q: "چیزی خلق می‌کنم (طرح، نوشته، ایده‌ی تازه برای کار).", o: FREQ, w: .5 },
  ]],
  ["psyche", "روان", "دو هفته‌ی گذشته را در نظر بگیر. این بخش غربالگری است، نه تشخیص.", [
    { id: "who1", q: "شاد و سرحال بوده‌ام.", o: WHO, g: "who" },
    { id: "who2", q: "آرام و راحت بوده‌ام.", o: WHO, g: "who" },
    { id: "who3", q: "فعال و پرانرژی بوده‌ام.", o: WHO, g: "who" },
    { id: "who4", q: "صبح‌ها سرحال و استراحت‌کرده بیدار شده‌ام.", o: WHO, g: "who" },
    { id: "who5", q: "زندگی روزمره‌ام پر از چیزهایی بوده که برایم جالب است.", o: WHO, g: "who" },
    { id: "phq1", q: "چقدر کم‌علاقگی یا لذت نبردن از کارها اذیتت کرده؟", o: PHQ, g: "phq" },
    { id: "phq2", q: "چقدر احساس غم، افسردگی یا ناامیدی اذیتت کرده؟", o: PHQ, g: "phq" },
    { id: "gad1", q: "چقدر احساس عصبی بودن، اضطراب یا بی‌قراری داشتی؟", o: PHQ, g: "gad" },
    { id: "gad2", q: "چقدر نتوانستی جلوی نگرانی را بگیری یا کنترلش کنی؟", o: PHQ, g: "gad" },
    { id: "pss1", q: "در یک ماه گذشته چقدر حس کردی نمی‌توانی چیزهای مهم زندگی‌ات را کنترل کنی؟", o: PSS, g: "pss" },
    { id: "pss2", q: "چقدر به توانایی‌ات در حل مشکلات شخصی‌ات مطمئن بودی؟", o: PSS, g: "pss", rev: 1 },
    { id: "pss3", q: "چقدر حس کردی کارها به میل تو پیش می‌رود؟", o: PSS, g: "pss", rev: 1 },
    { id: "pss4", q: "چقدر حس کردی سختی‌ها آن‌قدر روی هم جمع شده که از پسشان برنمی‌آیی؟", o: PSS, g: "pss" },
  ]],
  ["work", "کار", "کار و کسب‌وکارت، در یک ماه گذشته.", [
    { id: "uw1", q: "سر کار احساس می‌کنم پر از انرژی‌ام.", o: UWES, g: "uwes" },
    { id: "uw2", q: "به کارم شوق دارم.", o: UWES, g: "uwes" },
    { id: "uw3", q: "وقتی کار می‌کنم غرق کارم می‌شوم.", o: UWES, g: "uwes" },
    { id: "w_goal", q: "هدف کاری‌ام برای سه ماه آینده مشخص و نوشته‌شده است.", o: AGREE },
    { id: "w_prog", q: "در یک ماه گذشته به هدف اصلی کاری‌ام نزدیک‌تر شده‌ام.", o: AGREE, w: 1.5 },
    { id: "w_deep", q: "روزی چند ساعت کار متمرکز و بی‌وقفه داری؟", o: pick(["کمتر از ۱", "۱ تا ۲", "۲ تا ۳", "۳ تا ۴", "بیشتر از ۴"], [.1, .4, .6, .85, 1]), w: 1.5 },
    { id: "w_plan", q: "روزت را قبل از شروع برنامه‌ریزی می‌کنی؟", o: FREQ },
    { id: "w_inc", q: "از درآمد کارت از ۰ تا ۱۰ چقدر راضی هستی؟", o: TEN },
    { id: "w_grow", q: "در کارم چیز تازه یاد می‌گیرم و رشد می‌کنم.", o: AGREE },
    { id: "w_hrs", q: "در هفته چند ساعت کار می‌کنی؟", o: pick(["کمتر از ۳۰", "۳۰ تا ۴۵", "۴۵ تا ۵۵", "۵۵ تا ۶۵", "بیشتر از ۶۵"], [.7, 1, .8, .5, .3]), w: .5 },
  ]],
  ["money", "پول", "عددها را تقریبی بگو؛ مبلغ لازم نیست، فقط نسبت‌ها.", [
    { id: "f_em", q: "پس‌انداز در دسترست چند ماه از خرج زندگی‌ات را پوشش می‌دهد؟", o: pick(["هیچ", "کمتر از یک ماه", "۱ تا ۳ ماه", "۳ تا ۶ ماه", "بیشتر از ۶ ماه"], [0, .2, .5, .8, 1]), w: 2 },
    { id: "f_sv", q: "هر ماه چند درصد درآمدت را پس‌انداز یا سرمایه‌گذاری می‌کنی؟", o: pick(["هیچ یا منفی", "کمتر از ۱۰٪", "۱۰ تا ۲۰٪", "۲۰ تا ۳۰٪", "بیشتر از ۳۰٪"], [0, .4, .7, .9, 1]), w: 2 },
    { id: "f_db", q: "قسط و بدهی ماهانه چند درصد درآمدت است؟", o: pick(["هیچ", "کمتر از ۱۰٪", "۱۰ تا ۲۰٪", "۲۰ تا ۳۵٪", "بیشتر از ۳۵٪"], [1, .9, .7, .4, .1]), w: 1.5 },
    { id: "f_tr", q: "می‌دانی هر ماه دقیقاً پولت کجا خرج می‌شود؟", o: FREQ },
    { id: "f_bg", q: "بودجه‌ی ماهانه‌ی نوشته‌شده داری و طبقش خرج می‌کنی؟", o: pick(["بله", "دارم ولی رعایت نمی‌کنم", "نه"], [1, .5, .1]), w: .5 },
    { id: "f_inv", q: "دارایی‌ای داری که ارزشش رشد می‌کند (طلا، ملک، سهم در کسب‌وکار)؟", o: pick(["بله، قابل توجه", "کمی", "نه"], [1, .6, .2]) },
    { id: "f_st", q: "چقدر بابت پول نگرانی و فشار داری؟", o: pick(["هرگز", "به‌ندرت", "گاهی", "اغلب", "همیشه"], [1, .8, .55, .3, .1]) },
    { id: "f_gl", q: "هدف مالی‌ام را با مبلغ و تاریخ نوشته‌ام.", o: AGREE, w: .5 },
    { id: "f_stb", q: "درآمدت چقدر ثابت و قابل پیش‌بینی است؟", o: pick(["خیلی ثابت", "بیشتر وقت‌ها", "نامنظم"], [1, .6, .2]), w: .5 },
  ]],
  ["people", "روابط", "خانواده، دوستان و رابطه‌ی عاطفی.", [
    { id: "l1", q: "چقدر حس می‌کنی هم‌صحبت و همراه نداری؟", o: LONE, g: "lone" },
    { id: "l2", q: "چقدر حس می‌کنی کنار گذاشته شده‌ای؟", o: LONE, g: "lone" },
    { id: "l3", q: "چقدر احساس تنهایی و جدا بودن از دیگران داری؟", o: LONE, g: "lone" },
    { id: "p_cl", q: "چند نفر را داری که نیمه‌شب در گرفتاری بتوانی به آن‌ها زنگ بزنی؟", o: pick(["هیچ", "۱", "۲ تا ۳", "۴ تا ۵", "۶ یا بیشتر"], [0, .4, .7, .9, 1]), w: 1.5 },
    { id: "p_fam", q: "در هفته چقدر وقت باکیفیت (بی‌گوشی) با خانواده می‌گذرانی؟", o: pick(["هیچ", "کمتر از یک ساعت", "۱ تا ۳ ساعت", "۳ تا ۷ ساعت", "بیشتر از ۷"], [0, .3, .6, .85, 1]), w: 1.5 },
    { id: "p_par", q: "از رابطه‌ی عاطفی‌ات از ۰ تا ۱۰ چقدر راضی هستی؟", o: [...TEN, ["na", "رابطه‌ای ندارم"]], w: 1.5 },
    { id: "p_fr", q: "در یک ماه گذشته چند بار دوستانت را حضوری دیدی؟", o: pick(["هیچ", "۱", "۲ تا ۳", "۴ یا بیشتر"], [.1, .4, .7, 1]) },
    { id: "p_cf", q: "الان با یکی از نزدیکانت دلخوری یا مشکل حل‌نشده داری؟", o: pick(["نه", "بله"], [1, .5]), w: .5 },
    { id: "p_gv", q: "در هفته‌ی گذشته بی‌چشم‌داشت به کسی کمک کردی؟", o: pick(["بله", "نه"], [1, .5]), w: .5 },
  ]],
  ["meaning", "معنا", "رضایت از زندگی، هدف و ارزش‌ها.", [
    { id: "sw1", q: "زندگی‌ام از بیشتر جهات به ایده‌آلم نزدیک است.", o: SWLS, g: "swls" },
    { id: "sw2", q: "شرایط زندگی‌ام عالی است.", o: SWLS, g: "swls" },
    { id: "sw3", q: "از زندگی‌ام راضی‌ام.", o: SWLS, g: "swls" },
    { id: "sw4", q: "تا اینجا چیزهای مهمی را که در زندگی خواسته‌ام به دست آورده‌ام.", o: SWLS, g: "swls" },
    { id: "sw5", q: "اگر می‌توانستم زندگی‌ام را از نو شروع کنم، تقریباً چیزی را عوض نمی‌کردم.", o: SWLS, g: "swls" },
    { id: "g_pur", q: "می‌دانم زندگی‌ام برای چیست.", o: AGREE, w: 1.5 },
    { id: "g_val", q: "می‌توانم سه ارزش اصلی‌ام را بدون فکر کردن بگویم.", o: pick(["بله", "نه"], [1, .3]), w: .5 },
    { id: "g_aln", q: "کارهای هر روزم با چیزهایی که برایم مهم است هماهنگ است.", o: AGREE, w: 1.5 },
    { id: "g_vis", q: "تصویر روشنی از پنج سال بعدم دارم.", o: AGREE },
    { id: "g_grt", q: "هر روز چیزهایی پیدا می‌کنم که بابتشان شکرگزارم.", o: FREQ, w: .5 },
    { id: "g_spr", q: "برای خلوت با خودم وقت می‌گذارم (نماز، مدیتیشن، فکر کردن، طبیعت).", o: FREQ, w: .5 },
    { id: "g_cnt", q: "حس می‌کنم زندگی‌ام برای دیگران هم ارزش می‌سازد.", o: AGREE },
  ]],
  ["life", "محیط و تفریح", "خانه، نظم، استراحت و تفریح.", [
    { id: "e_home", q: "از خانه‌ات (راحتی، فضا، زیبایی) از ۰ تا ۱۰ چقدر راضی هستی؟", o: TEN, w: 1.5 },
    { id: "e_ord", q: "خانه‌ات مرتب و منظم است.", o: FREQ },
    { id: "e_wk", q: "محل کارت آرام و منظم است.", o: FREQ },
    { id: "e_fun", q: "در هفته چند ساعت فقط برای دل خودت وقت می‌گذاری (سرگرمی، ورزش تفریحی)؟", o: pick(["هیچ", "کمتر از ۲", "۲ تا ۵", "۵ تا ۱۰", "بیشتر از ۱۰"], [0, .3, .7, 1, .9]), w: 1.5 },
    { id: "e_hob", q: "سرگرمی فعالی داری که مرتب انجامش بدهی؟", o: pick(["بله", "نه"], [1, .3]), w: .5 },
    { id: "e_nat", q: "در هفته چقدر بیرون از خانه و در طبیعت یا هوای آزاد هستی؟", o: pick(["هیچ", "کمتر از یک ساعت", "۱ تا ۳ ساعت", "بیشتر از ۳ ساعت"], [0, .4, .8, 1]) },
    { id: "e_trp", q: "در ۱۲ ماه گذشته چند سفر برای استراحت رفتی؟", o: pick(["هیچ", "۱", "۲ تا ۳", "۴ یا بیشتر"], [.2, .6, .9, 1]), w: .5 },
    { id: "e_rst", q: "یک روز در هفته واقعاً استراحت می‌کنی؟", o: FREQ },
    { id: "e_adm", q: "کارهای عقب‌افتاده‌ی خانه و اداری روی هم جمع شده است.", o: pick(["کاملاً مخالفم", "مخالفم", "نه موافق، نه مخالف", "موافقم", "کاملاً موافقم"], [1, .8, .5, .3, .1]) },
  ]],
];
const SHORT = { m_read: "زمان کتاب خواندن", m_books: "کتاب‌های تمام‌شده", m_learn: "یادگیری آگاهانه", m_focus: "تمرکز", m_scr: "گوشی و شبکه‌های اجتماعی", m_new: "مهارت تازه", m_cur: "کنجکاوی", m_plan: "برنامه‌ی یادگیری", m_crt: "خلق کردن",
  w_goal: "هدف سه‌ماهه‌ی نوشته‌شده", w_prog: "پیشرفت به سمت هدف اصلی", w_deep: "کار عمیق", w_plan: "برنامه‌ریزی روز", w_inc: "رضایت از درآمد", w_grow: "رشد در کار", w_hrs: "ساعت کار در هفته",
  f_em: "پس‌انداز اضطراری", f_sv: "نرخ پس‌انداز", f_db: "بدهی و قسط", f_tr: "دانستن جای خرج‌ها", f_bg: "بودجه‌ی ماهانه", f_inv: "دارایی رو به رشد", f_st: "فشار مالی", f_gl: "هدف مالی نوشته‌شده", f_stb: "ثبات درآمد",
  p_cl: "آدم‌های قابل اتکا", p_fam: "وقت باکیفیت با خانواده", p_par: "رابطه‌ی عاطفی", p_fr: "دیدن دوستان", p_cf: "دلخوری حل‌نشده", p_gv: "کمک به دیگران",
  g_pur: "دانستن هدف زندگی", g_val: "روشن بودن ارزش‌ها", g_aln: "هماهنگی روزها با ارزش‌ها", g_vis: "تصویر پنج سال بعد", g_grt: "شکرگزاری", g_spr: "خلوت با خود", g_cnt: "ارزش برای دیگران",
  e_home: "رضایت از خانه", e_ord: "نظم خانه", e_wk: "نظم محل کار", e_fun: "وقت برای دل خود", e_hob: "سرگرمی فعال", e_nat: "هوای آزاد و طبیعت", e_trp: "سفر", e_rst: "روز استراحت", e_adm: "کارهای عقب‌افتاده" };
for (const [, , , L] of SECTIONS) for (const q of L) if (SHORT[q.id]) q.short = SHORT[q.id];
const QS = Object.fromEntries(SECTIONS.flatMap(([k, , , L]) => L.map(q => [q.id, { ...q, k }])));

// ---- scoring ----
const avg = L => { const x = L.filter(v => v !== null && v !== undefined && !Number.isNaN(v)); return x.length ? x.reduce((a, b) => a + b, 0) / x.length : null; };
// a plain question: options made with pick() hold the score itself; AGREE/FREQ (0–4) and TEN (0–10) are scaled
function norm(q, v) {
  if (v === undefined || v === null || v === "" || v === "na") return null;
  if (q.o === AGREE || q.o === FREQ) return +v / 4;
  if (q.o === TEN || (q.o && q.o[0] === TEN[0] && q.o.length === 12)) return +v / 10;
  return +v;
}
function bmiScore(b) { return b < 18.5 ? .5 : b < 25 ? 1 : b < 30 ? .6 : b < 35 ? .3 : .1; }

export function scoreAll(A) {
  const g = (id) => A[id] === undefined || A[id] === "" ? null : +A[id];
  const res = {}, flags = [];
  const plain = k => SECTIONS.find(s => s[0] === k)[3].filter(q => !q.g && !q.n && !/^b_(vd|md|wd)$/.test(q.id)).map(q => ({ q, v: norm(q, A[q.id]), w: q.w || 1 }));
  const pack = (k, items) => { // items: [{label, v (0–1), w}]
    const use = items.filter(x => x.v !== null && x.v !== undefined), sw = use.reduce((a, x) => a + x.w, 0);
    const s = sw ? Math.round(use.reduce((a, x) => a + x.w * x.v, 0) / sw * 100) / 10 : null;
    res[k] = { s, low: use.slice().sort((a, b) => a.v - b.v).filter(x => x.v < .6).slice(0, 3).map(x => x.label), high: use.slice().sort((a, b) => b.v - a.v).filter(x => x.v >= .8).slice(0, 2).map(x => x.label), n: use.length };
  };
  const lab = q => q.short || q.q;

  // body
  { const h = g("b_h"), w = g("b_w"), bmi = h && w ? w / (h / 100) ** 2 : null;
    const sh = g("b_sh"), shS = sh === null ? null : sh >= 7 && sh <= 9 ? 1 : (sh >= 6 && sh < 7) || (sh > 9 && sh <= 10) ? .6 : .2;
    const met = 8 * (g("b_vd") || 0) * (g("b_vm") || 0) + 4 * (g("b_md") || 0) * (g("b_mm") || 0) + 3.3 * (g("b_wd") || 0) * (g("b_wm") || 0);
    const actAns = ["b_vd", "b_md", "b_wd"].some(x => g(x) !== null);
    const act = !actAns ? null : met >= 3000 ? 1 : met >= 1500 ? .85 : met >= 600 ? .6 : met > 0 ? .3 : 0;
    const P = Object.fromEntries(plain("body").map(x => [x.q.id, x.v]));
    const sleep = avg([shS, P.b_sq, P.b_fr]), diet = avg([P.b_veg, P.b_sug, P.b_fast, P.b_meal]);
    pack("body", [{ label: "خواب", v: sleep, w: 2 }, { label: "تحرک و ورزش", v: act, w: 2 }, { label: "تغذیه", v: diet, w: 2 }, { label: "وزن نسبت به قد (BMI)", v: bmi ? bmiScore(bmi) : null, w: 1 },
      { label: "ساعت‌های نشستن", v: P.b_sit, w: 1 }, { label: "انرژی روزانه", v: P.b_en, w: 1 }, { label: "سیگار و قلیان", v: P.b_smk, w: 1 }, { label: "چکاپ پزشکی", v: P.b_chk, w: .5 }]);
    res.body.extra = { bmi: bmi ? Math.round(bmi * 10) / 10 : null, met: actAns ? Math.round(met) : null, sleepH: sh }; }
  // mind
  pack("mind", plain("mind").map(x => ({ label: x.q.short || x.q.q, v: x.v, w: x.w })));
  // psyche
  { const sum = ids => ids.every(i => g(i) !== null) ? ids.reduce((a, i) => a + g(i), 0) : null;
    const who = sum(["who1", "who2", "who3", "who4", "who5"]), phq = sum(["phq1", "phq2"]), gad = sum(["gad1", "gad2"]);
    const pssR = ["pss1", "pss2", "pss3", "pss4"].every(i => g(i) !== null) ? g("pss1") + (4 - g("pss2")) + (4 - g("pss3")) + g("pss4") : null;
    pack("psyche", [{ label: "حال خوب (WHO-5)", v: who === null ? null : who / 25, w: 4 }, { label: "حال و انگیزه (PHQ-2)", v: phq === null ? null : 1 - phq / 6, w: 2 },
      { label: "اضطراب و نگرانی (GAD-2)", v: gad === null ? null : 1 - gad / 6, w: 2 }, { label: "استرس (PSS-4)", v: pssR === null ? null : 1 - pssR / 16, w: 2 }]);
    res.psyche.extra = { who5: who === null ? null : who * 4, phq2: phq, gad2: gad, pss4: pssR };
    if (who !== null && who * 4 <= 28) flags.push("who");
    if (phq !== null && phq >= 3) flags.push("phq");
    if (gad !== null && gad >= 3) flags.push("gad"); }
  // work
  { const U = ["uw1", "uw2", "uw3"].map(g), uw = U.every(x => x !== null) ? U.reduce((a, b) => a + b, 0) / 18 : null;
    pack("work", [{ label: "انرژی و شوق کار (UWES-3)", v: uw, w: 2 }, ...plain("work").map(x => ({ label: x.q.short || x.q.q, v: x.v, w: x.w }))]);
    res.work.extra = { uwes3: uw === null ? null : Math.round(uw * 60) / 10 }; }
  // money
  pack("money", plain("money").map(x => ({ label: x.q.short || x.q.q, v: x.v, w: x.w })));
  // people
  { const L3 = ["l1", "l2", "l3"].map(g), lone = L3.every(x => x !== null) ? L3.reduce((a, b) => a + b, 0) : null;
    pack("people", [{ label: "تنهایی (۳ سؤالی)", v: lone === null ? null : 1 - (lone - 3) / 6, w: 2 }, ...plain("people").map(x => ({ label: x.q.short || x.q.q, v: x.v, w: x.w }))]);
    res.people.extra = { lonely3: lone }; }
  // meaning
  { const W = ["sw1", "sw2", "sw3", "sw4", "sw5"].map(g), sw = W.every(x => x !== null) ? W.reduce((a, b) => a + b, 0) : null;
    pack("meaning", [{ label: "رضایت از زندگی (SWLS)", v: sw === null ? null : (sw - 5) / 30, w: 2 }, ...plain("meaning").map(x => ({ label: x.q.short || x.q.q, v: x.v, w: x.w }))]);
    res.meaning.extra = { swls: sw }; }
  // life
  pack("life", plain("life").map(x => ({ label: x.q.short || x.q.q, v: x.v, w: x.w })));
  res.flags = flags;
  return res;
}

// ---- the pages ----
export function assessModule(ctx) {
  const S = () => ctx.S, st = () => S().assess || (S().assess = { draft: {}, cur: null, hist: [] });
  let step = 0;
  const A = () => st().draft;

  function q1(q) {
    const v = A()[q.id];
    if (q.n) return `<div class="aq"><p>${esc(q.q)}${q.opt ? " <small>(اگر صفر بود، خالی بگذار)</small>" : ""}</p><div class="anum"><input type="text" inputmode="decimal" data-an="${q.id}" value="${v ?? ""}" placeholder="${fa(q.n[1])} تا ${fa(q.n[2])}"><span>${q.n[0]}</span></div></div>`;
    return `<div class="aq${v !== undefined ? " ok" : ""}"><p>${esc(q.q)}</p><div class="seg wrap${q.o.length > 7 ? " ten" : ""}">${q.o.map(([k, t]) => `<button type="button" data-aq="${q.id}" data-v="${k}" class="${String(v) === String(k) ? "on" : ""}">${t}</button>`).join("")}</div></div>`;
  }
  function page() {
    if (step >= SECTIONS.length) return result();
    const [k, title, intro, L] = SECTIONS[step], miss = L.filter(q => !q.opt && (A()[q.id] === undefined || A()[q.id] === "")).length;
    return `<div class="assess" style="--c:var(--d-${k})">
      <div class="ahead"><button class="back" data-asn="exit">→ بستن</button><span class="num">${fa(step + 1)} از ${fa(SECTIONS.length)}</span></div>
      <div class="bar"><i style="width:${(step) / SECTIONS.length * 100}%"></i></div>
      <h1 class="ttl" style="color:var(--c)">${title}</h1><p class="lead">${intro}</p>
      ${L.map(q1).join("")}
      <div class="anav">${step ? `<button class="btn ghost" data-asn="prev">قبلی</button>` : "<span></span>"}<button class="btn" data-asn="next">${step === SECTIONS.length - 1 ? "دیدن نتیجه" : "بعدی"}${miss ? ` <small>(${fa(miss)} بی‌جواب)</small>` : ""}</button></div></div>`;
  }
  function result() {
    const c = st().cur; if (!c) return "";
    const R = c.res, fl = R.flags || [];
    const rows = SECTIONS.map(([k, t]) => { const r = R[k]; return `<div class="ares" style="--c:var(--d-${k})"><div class="lv"><b>${t}</b><b class="num">${r.s === null ? "–" : fa(r.s)}<small>/۱۰</small></b></div>
      <div class="bar"><i style="width:${(r.s || 0) * 10}%"></i></div>
      ${r.low.length ? `<small class="lo">پایین: ${r.low.map(esc).join("، ")}</small>` : ""}${r.high.length ? `<small class="hi2">قوی: ${r.high.map(esc).join("، ")}</small>` : ""}</div>`; }).join("");
    const ex = R.body.extra, ps = R.psyche.extra;
    return `<div class="assess"><button class="back" data-asn="exit">→ برگشت</button>
      <h1 class="ttl">نتیجه‌ی ارزیابی</h1><p class="lead">${ctx.faFull(c.day)} · این نقطه‌ی شروع توست. هر ماه دوباره ارزیابی کن تا مسیرت دیده شود.</p>
      ${fl.length ? `<section class="card warn"><b>یک نکته‌ی مهم</b><p>جواب‌هایت در بخش «روان» نشان می‌دهد این روزها فشار زیادی رویت است${fl.includes("who") ? " و حال خوبت پایین است" : ""}. این فقط غربالگری است، نه تشخیص؛ ولی پیشنهاد جدی‌ام این است که با یک روان‌شناس یا مشاور صحبت کنی. این هم بخشی از قوی شدن است.</p></section>` : ""}
      <section class="card">${rows}</section>
      <section class="card kv">${ex.bmi ? `<div class="lv"><span>BMI</span><b class="num">${fa(ex.bmi)}</b></div>` : ""}${ex.met !== null ? `<div class="lv"><span>فعالیت بدنی در هفته</span><b class="num">${fa(ex.met)} MET-دقیقه</b></div>` : ""}${ps.who5 !== null ? `<div class="lv"><span>WHO-5 (از ۱۰۰)</span><b class="num">${fa(ps.who5)}</b></div>` : ""}${R.meaning.extra.swls !== null ? `<div class="lv"><span>رضایت از زندگی (۵ تا ۳۵)</span><b class="num">${fa(R.meaning.extra.swls)}</b></div>` : ""}</section>
      <button class="btn wide" data-coach="go">برو پیش مربی با این نتیجه</button>
      <button class="add" data-asn="redo">ویرایش جواب‌ها</button></div>`;
  }
  function finish() {
    const a = { ...A() }, res = scoreAll(a), d = today();
    st().cur = { day: d, answers: a, res };
    st().hist = (st().hist || []).filter(h => h.day !== d); st().hist.push({ day: d, scores: Object.fromEntries(SECTIONS.map(([k]) => [k, res[k].s])) });
    const w = +a.b_w; if (w) { const P = S().parts || (S().parts = {}); const m = P["body.weight"] || (P["body.weight"] = { days: {} }); m.days[d] = w; }
    ctx.gain(100, null); ctx.save();
  }
  function click(t) {
    const b = t.closest("[data-aq]");
    if (b) { A()[b.dataset.aq] = isNaN(+b.dataset.v) ? b.dataset.v : +b.dataset.v; ctx.save(); const box = b.closest(".aq"); box.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); box.classList.add("ok"); return true; }
    const n = t.closest("[data-asn]"); if (!n) return false;
    const a = n.dataset.asn;
    if (a === "exit") { ctx.close(); return true; }
    if (a === "prev") step = Math.max(0, step - 1);
    if (a === "next") { if (step === SECTIONS.length - 1) finish(); step++; }
    if (a === "redo") { st().draft = { ...(st().cur ? st().cur.answers : {}) }; step = 0; }
    ctx.render(); document.getElementById("scr").scrollTop = 0; return true;
  }
  function input(e) { const t = e.target; if (t.dataset.an === undefined) return false; const v = String(t.value).replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٫,]/g, "."); A()[t.dataset.an] = v === "" ? "" : +v; ctx.save(); return true; }
  const start = s => { step = s ?? 0; if (step === 0 && st().cur && !Object.keys(A()).length) st().draft = { ...st().cur.answers }; };
  const showResult = () => { step = SECTIONS.length; };
  return { page, click, input, start, showResult, has: () => !!(S().assess && S().assess.cur), cur: () => S().assess && S().assess.cur };
}
