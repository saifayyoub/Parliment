import type { GazetteRecord, QuestionRecord, SittingRecord } from "./types";

// Every value below is copied from a captured official fixture. No field is inferred
// from a filename, a UI counter or a neighbouring record. `sourceUrl` and `fetchedAt`
// come from the matching `.meta.json` sidecar.

const REP_ITEM =
  "https://www.chambredesrepresentants.ma/ar/seance-pleiniere/jlst-alasylt-alshfhyt-alasbwyt-39";
const REP_ITEM_FETCHED = "2026-11-27T23:08:15.290540+00:00";
const CON_TAB4 =
  "https://www.chambredesconseillers.ma/ar/%D8%A7%D9%84%D8%AC%D9%84%D8%B3%D8%A7%D8%AA?field_trimestre_tid=All&qt-jalassat_tabs=4&page=0";
const CON_TAB4_FETCHED = "2026-11-27T23:09:24.843813+00:00";
const REP_WRITTEN =
  "https://www.chambredesrepresentants.ma/ar/%D9%85%D8%B1%D8%A7%D9%82%D8%A8%D8%A9-%D8%A7%D9%84%D8%B9%D9%85%D9%84-%D8%A7%D9%84%D8%AD%D9%83%D9%88%D9%85%D9%8A/%D8%A7%D9%84%D8%A3%D8%B3%D9%80%D8%A6%D9%84%D8%A9-%D8%A7%D9%84%D9%83%D8%AA%D8%A7%D8%A8%D9%8A%D8%A9/hwl-alkhsas-fy-albnyat-waltjhyzat-alryadyt-bmdynt-bwdhnyb";
const REP_WRITTEN_FETCHED = "2026-11-27T23:14:03.578425+00:00";
const REP_ORAL =
  "https://www.chambredesrepresentants.ma/ar/%D9%85%D8%B1%D8%A7%D9%82%D8%A8%D8%A9-%D8%A7%D9%84%D8%B9%D9%85%D9%84-%D8%A7%D9%84%D8%AD%D9%83%D9%88%D9%85%D9%8A/%D8%A7%D9%84%D8%A3%D8%B3%D8%A6%D9%84%D8%A9-%D8%A7%D9%84%D8%B4%D9%81%D9%88%D9%8A%D8%A9/arsa-mnzwmt-wtnyt-lttb-wtqyym-bramj-aladmaj-alajtmay";
const REP_ORAL_FETCHED = "2026-11-27T23:14:02.599171+00:00";
const REP_GAZETTE =
  "https://www.chambredesrepresentants.ma/ar/%D8%A7%D9%84%D8%AC%D8%B1%D9%8A%D8%AF%D8%A9-%D8%A7%D9%84%D8%B1%D8%B3%D9%85%D9%8A%D8%A9/212";
const REP_GAZETTE_FETCHED = "2026-11-27T23:14:01.293860+00:00";

export const demoSittings: SittingRecord[] = [
  {
    id: "demo-rep-17",
    chamberCode: "representants",
    chamberAr: "مجلس النواب",
    chamberFr: "Chambre des représentants",
    legislatureAr: "2026-2031",
    legislativeYearAr: "2026-2027",
    sessionAr: "دورة أكتوبر 2026",
    kind: "oral_questions",
    officialNumber: 17,
    sittingDate: "2026-11-23",
    titleAr: "جلسة الأسئلة الشفهية الأسبوعية",
    titleFr: null,
    agendaTextAr: "جلسة الأسئلة الشفهية الأسبوعية",
    presidingOfficer: "السيد محمد جودار، النائب السادس لرئيس مجلس النواب",
    secretary: "السيدة فاطمة الزهراء بصراوي، أمينة المجلس",
    voteResult: null,
    sourceUrl: REP_ITEM,
    fetchedAt: REP_ITEM_FETCHED,
    documents: [
      {
        role: "minutes",
        labelAr: "17-CDR23112026.pdf",
        labelFr: "17-CDR23112026.pdf",
        sourceUrl:
          "https://www.chambredesrepresentants.ma/sites/default/files/seances/17-CDR23112026.pdf",
      },
    ],
  },
  {
    id: "demo-con-299",
    chamberCode: "conseillers",
    chamberAr: "مجلس المستشارين",
    chamberFr: "Chambre des conseillers",
    legislatureAr: null,
    legislativeYearAr: null,
    sessionAr: null,
    kind: "special",
    officialNumber: 299,
    sittingDate: "2026-07-13",
    titleAr: null,
    titleFr: null,
    agendaTextAr: null,
    presidingOfficer: "السيد لحسن حداد: النائب الرابع للرئيس",
    secretary: null,
    voteResult: null,
    sourceUrl: CON_TAB4,
    fetchedAt: CON_TAB4_FETCHED,
    documents: [
      {
        role: "minutes",
        labelAr: "2026-299.pdf",
        labelFr: "2026-299.pdf",
        sourceUrl: "https://www.chambredesconseillers.ma/docs/seances/2026-299.pdf",
      },
    ],
  },
  {
    id: "demo-con-297",
    chamberCode: "conseillers",
    chamberAr: "مجلس المستشارين",
    chamberFr: "Chambre des conseillers",
    legislatureAr: null,
    legislativeYearAr: null,
    sessionAr: null,
    kind: "special",
    officialNumber: 297,
    sittingDate: "2026-07-07",
    titleAr: null,
    titleFr: null,
    agendaTextAr: null,
    presidingOfficer: "السيد عبد القادر سلامة: النائب الأول للرئيس",
    secretary: null,
    voteResult: null,
    sourceUrl: CON_TAB4,
    fetchedAt: CON_TAB4_FETCHED,
    documents: [
      {
        role: "minutes",
        labelAr: "2026-297.pdf",
        labelFr: "2026-297.pdf",
        sourceUrl: "https://www.chambredesconseillers.ma/docs/seances/2026-297.pdf",
      },
    ],
  },
];

export const demoQuestions: QuestionRecord[] = [
  {
    id: "demo-q-1597",
    chamberCode: "representants",
    chamberAr: "مجلس النواب",
    chamberFr: "Chambre des représentants",
    questionType: "written",
    officialNumber: 1597,
    subjectAr: "حول الخصاص في البنيات والتجهيزات الرياضية بمدينة بوذنيب",
    bodyAr:
      "تعاني مدينة بوذنيب من خصاص واضح في البنيات والتجهيزات الرياضية، حيث تعد، حسب المعطيات المحلية، المركز الحضري الوحيد بالإقليم الذي لا يتوفر على قاعة رياضية مغطاة، فضلا عن عدم توفر ملعبها البلدي على العشب، الأمر الذي يحد من ممارسة الأنشطة الرياضية ويحرم الشباب والجمعيات الرياضية من فضاءات ملائمة للتدريب والتنافس.\nلذا، نسائلكم السيد الوزير المحترم؛\n- عن التدابير التي تعتزم وزارتكم اتخاذها لتدارك هذا الخصاص، وعن إمكانية برمجة إحداث قاعة رياضية مغطاة وتأهيل الملعب البلدي وتعشيبه، بما يضمن حق شباب المدينة في ممارسة الرياضة والاستفادة من التجهيزات الرياضية الأساسية؟",
    askedDate: null,
    answerDate: null,
    answerTextAr: null,
    status: "unanswered",
    ministry: "وزير الشباب والثقافة والرياضة",
    groupAr: "فريق العدالة والتنمية",
    sourceUrl: REP_WRITTEN,
    fetchedAt: REP_WRITTEN_FETCHED,
  },
  {
    id: "demo-q-1348",
    chamberCode: "representants",
    chamberAr: "مجلس النواب",
    chamberFr: "Chambre des représentants",
    questionType: "oral",
    officialNumber: 1348,
    subjectAr: "إرساء منظومة وطنية لتتبع وتقييم برامج الإدماج الاجتماعي.",
    bodyAr:
      "نسائلكم عن التدابير التي تعتزم الوزارة اتخاذها لإرساء منظومة وطنية موحدة لتتبع وتقييم برامج الإدماج الاجتماعي، بما يسمح بقياس النتائج المحققة وربط الاعتمادات المالية المرصودة بمستوى الإنجاز والأثر الاجتماعي الفعلي؟",
    askedDate: null,
    answerDate: null,
    answerTextAr: null,
    status: "unanswered",
    ministry: null,
    groupAr: "فريق الأصالة و المعاصرة",
    sourceUrl: REP_ORAL,
    fetchedAt: REP_ORAL_FETCHED,
  },
];

export const demoGazetteIssues: GazetteRecord[] = [
  {
    id: "demo-gazette-212",
    chamberCode: "representants",
    chamberAr: "مجلس النواب",
    chamberFr: "Chambre des représentants",
    issueNumber: 212,
    publishedDate: "2026-06-10",
    // First five lines only; the UI labels this as an excerpt, not the full sommaire.
    indexTextAr:
      "محضر الجلسة الثالثة والعشرين بعد الثلاثمائة ليوم الاثنين 15 ذي الحجة 1447 (01 يونيو 2026).\n" +
      "جدول الأعمال: مناقشة الأسئلة الشفهية المتعلقة بالقطاعات الحكومية التالية:\n" +
      "•\tالصحة والحماية الاجتماعية؛\n" +
      "•\tالوزارة المنتدبة لدى رئيس الحكومة المكلفة بالاستثمار والتقائية وتقييم السياسات العمومية؛\n" +
      "•\tالتعليم العالي والبحث العلمي والابتكار؛\n" +
      "•\tالوزارة المنتدبة لدى رئيس الحكومة المكلفة بالعلاقات مع البرلمان.",
    document: {
      role: "gazette_pdf",
      labelAr: "B.O-CDR-212-10062026.pdf",
      labelFr: "B.O-CDR-212-10062026.pdf",
      sourceUrl:
        "https://www.chambredesrepresentants.ma/sites/default/files/2026-07/B.O-CDR-212-10062026.pdf",
    },
    sourceUrl: REP_GAZETTE,
    fetchedAt: REP_GAZETTE_FETCHED,
  },
];
