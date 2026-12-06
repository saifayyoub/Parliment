import type {
  BillRecord,
  GazetteRecord,
  QuestionRecord,
  ReportRecord,
  SittingRecord,
} from "./types";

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

export const demoBills: BillRecord[] = [
  {
    id: "demo-bill-rep-60-26",
    chamberCode: "representants",
    chamberAr: "مجلس النواب",
    chamberFr: "Chambre des représentants",
    billNumberAr: "60.26",
    titleAr: "مشروع قانون المالية رقم 60.26 للسنة المالية 2027",
    titleFr: null,
    origin: null,
    stageLabelAr: "صادق عليه مجلس النواب - القراءة 1",
    sourceUrl:
      "https://www.chambredesrepresentants.ma/ar/%D8%A7%D9%84%D9%86%D8%B5%D9%88%D8%B5-%D8%A7%D9%84%D8%AA%D8%B4%D8%B1%D9%8A%D8%B9%D9%8A%D8%A9/mshrw-qanwn-almalyt-rqm-6026-llsnt-almalyt-2027",
    fetchedAt: "2026-11-27T23:00:49.705271+00:00",
    documents: [],
  },
  {
    id: "demo-bill-rep-05-26",
    chamberCode: "representants",
    chamberAr: "مجلس النواب",
    chamberFr: "Chambre des représentants",
    billNumberAr: "05.26",
    titleAr:
      "مشروع قانون رقم 05.26 يتعلق بنظام الأرصاد الجوية والمناخ وبإحداث الوكالة المغربية للأرصاد الجوية والمناخ",
    titleFr: null,
    origin: null,
    stageLabelAr: "قيد الدرس - القراءة 1 – أحيل على اللجنة",
    sourceUrl:
      "https://www.chambredesrepresentants.ma/ar/%D8%A7%D9%84%D9%86%D8%B5%D9%88%D8%B5-%D8%A7%D9%84%D8%AA%D8%B4%D8%B1%D9%8A%D8%B9%D9%8A%D8%A9/mshrw-qanwn-rqm-0526-ytlq-bnzam-alarsad-aljwyt-walmnakh-wbahdath-alwkalt-0",
    fetchedAt: "2026-11-27T23:00:49.705271+00:00",
    documents: [],
  },
  {
    id: "demo-bill-con-60-26",
    chamberCode: "conseillers",
    chamberAr: "مجلس المستشارين",
    chamberFr: "Chambre des conseillers",
    billNumberAr: "60.26",
    titleAr: "مشروع قانون المالية رقم 60.26 للسنة المالية 2027",
    titleFr: null,
    origin: "ورد على المجلس من مجلس النواب",
    stageLabelAr:
      "- ورد على المجلس من مجلس النواب - نص مشروع قانون المالية كما أحيل إلى مجلس المستشارين",
    sourceUrl:
      "https://www.chambredesconseillers.ma/docs/%D9%86%D8%B5%D9%88%D8%B5%20%D8%AA%D8%B4%D8%B1%D9%8A%D8%B9%D9%8A%D8%A9/%D9%85%D8%B4%D8%B1%D9%88%D8%B9%20%D9%82%D8%A7%D9%86%D9%88%D9%86%20%D8%A7%D9%84%D9%85%D8%A7%D9%84%D9%8A%D8%A9%20%D8%B1%D9%82%D9%85%2060.26%20%D9%84%D9%84%D8%B3%D9%86%D8%A9%20%D8%A7%D9%84%D9%85%D8%A7%D9%84%D9%8A%D8%A9%202027.pdf",
    fetchedAt: "2026-11-27T23:02:24.874609+00:00",
    documents: [
      {
        role: "bill_text",
        labelAr:
          "%D9%85%D8%B4%D8%B1%D9%88%D8%B9%20%D9%82%D8%A7%D9%86%D9%88%D9%86%20%D8%A7%D9%84%D9%85%D8%A7%D9%84%D9%8A%D8%A9%20%D8%B1%D9%82%D9%85%2060.26%20%D9%84%D9%84%D8%B3%D9%86%D8%A9%20%D8%A7%D9%84%D9%85%D8%A7%D9%84%D9%8A%D8%A9%202027.pdf",
        labelFr:
          "%D9%85%D8%B4%D8%B1%D9%88%D8%B9%20%D9%82%D8%A7%D9%86%D9%88%D9%86%20%D8%A7%D9%84%D9%85%D8%A7%D9%84%D9%8A%D8%A9%20%D8%B1%D9%82%D9%85%2060.26%20%D9%84%D9%84%D8%B3%D9%86%D8%A9%20%D8%A7%D9%84%D9%85%D8%A7%D9%84%D9%8A%D8%A9%202027.pdf",
        sourceUrl:
          "https://www.chambredesconseillers.ma/docs/%D9%86%D8%B5%D9%88%D8%B5%20%D8%AA%D8%B4%D8%B1%D9%8A%D8%B9%D9%8A%D8%A9/%D9%85%D8%B4%D8%B1%D9%88%D8%B9%20%D9%82%D8%A7%D9%86%D9%88%D9%86%20%D8%A7%D9%84%D9%85%D8%A7%D9%84%D9%8A%D8%A9%20%D8%B1%D9%82%D9%85%2060.26%20%D9%84%D9%84%D8%B3%D9%86%D8%A9%20%D8%A7%D9%84%D9%85%D8%A7%D9%84%D9%8A%D8%A9%202027.pdf",
      },
    ],
  },
  {
    id: "demo-bill-con-40-26",
    chamberCode: "conseillers",
    chamberAr: "مجلس المستشارين",
    chamberFr: "Chambre des conseillers",
    billNumberAr: "40.26",
    titleAr:
      "مشروع قانون رقم 40.26 بشأن إحداث المدرسة متعددة التخصصات للعلوم الزراعية وعلوم الأحياء بأكادير",
    titleFr: null,
    origin: "ورد على المجلس من مجلس النواب",
    stageLabelAr:
      "- ورد على المجلس من مجلس النواب بتاريخ 14 يوليوز 2026؛ - مشروع القانون كما أحيل على مجلس المستشارين - أحيل إلى لجنة القطاعات الانتاجية بتاريخ 21 يوليوز 2026.",
    sourceUrl:
      "https://www.chambredesconseillers.ma/docs/%D9%86%D8%B5%D9%88%D8%B5%20%D8%AA%D8%B4%D8%B1%D9%8A%D8%B9%D9%8A%D8%A9/%D9%85%D8%B4%D8%B1%D9%88%D8%B9%20%D9%82%D8%A7%D9%86%D9%88%D9%86%20%D8%B1%D9%82%D9%85%2040.26%20%D9%83%D9%85%D8%A7%20%D9%88%D8%B1%D8%AF%20%D8%B9%D9%84%D9%89%20%D9%85%D8%AC%D9%84%D8%B3%20%D8%A7%D9%84%D9%85%D8%B3%D8%AA%D8%B4%D8%A7%D8%B1%D9%8A%D9%86.pdf",
    fetchedAt: "2026-11-27T23:02:24.874609+00:00",
    documents: [
      {
        role: "bill_text",
        labelAr:
          "%D9%85%D8%B4%D8%B1%D9%88%D8%B9%20%D9%82%D8%A7%D9%86%D9%88%D9%86%20%D8%B1%D9%82%D9%85%2040.26%20%D9%83%D9%85%D8%A7%20%D9%88%D8%B1%D8%AF%20%D8%B9%D9%84%D9%89%20%D9%85%D8%AC%D9%84%D8%B3%20%D8%A7%D9%84%D9%85%D8%B3%D8%AA%D8%B4%D8%A7%D8%B1%D9%8A%D9%86.pdf",
        labelFr:
          "%D9%85%D8%B4%D8%B1%D9%88%D8%B9%20%D9%82%D8%A7%D9%86%D9%88%D9%86%20%D8%B1%D9%82%D9%85%2040.26%20%D9%83%D9%85%D8%A7%20%D9%88%D8%B1%D8%AF%20%D8%B9%D9%84%D9%89%20%D9%85%D8%AC%D9%84%D8%B3%20%D8%A7%D9%84%D9%85%D8%B3%D8%AA%D8%B4%D8%A7%D8%B1%D9%8A%D9%86.pdf",
        sourceUrl:
          "https://www.chambredesconseillers.ma/docs/%D9%86%D8%B5%D9%88%D8%B5%20%D8%AA%D8%B4%D8%B1%D9%8A%D8%B9%D9%8A%D8%A9/%D9%85%D8%B4%D8%B1%D9%88%D8%B9%20%D9%82%D8%A7%D9%86%D9%88%D9%86%20%D8%B1%D9%82%D9%85%2040.26%20%D9%83%D9%85%D8%A7%20%D9%88%D8%B1%D8%AF%20%D8%B9%D9%84%D9%89%20%D9%85%D8%AC%D9%84%D8%B3%20%D8%A7%D9%84%D9%85%D8%B3%D8%AA%D8%B4%D8%A7%D8%B1%D9%8A%D9%86.pdf",
      },
    ],
  },
];

export const demoReports: ReportRecord[] = [
  {
    id: "demo-report-committee-60-26",
    chamberCode: "representants",
    chamberAr: "مجلس النواب",
    chamberFr: "Chambre des représentants",
    reportKind: "committee",
    titleAr: "مشروع قانون المالية رقم 60.26 للسنة المالية 2027 - تقرير اللجنة في القراءة الأولى",
    titleFr: null,
    sectionLabelAr: null,
    committeeNameAr: null,
    publishedDate: null,
    bill: {
      id: "demo-bill-rep-60-26",
      billNumberAr: "60.26",
      titleAr: "مشروع قانون المالية رقم 60.26 للسنة المالية 2027",
      titleFr: null,
    },
    document: {
      role: "committee_report",
      labelAr: "1erepartieUP.pdf",
      labelFr: "1erepartieUP.pdf",
      sourceUrl: "https://www.chambredesrepresentants.ma/sites/default/files/loi/1erepartieUP.pdf",
    },
    sourceUrl: "https://www.chambredesrepresentants.ma/sites/default/files/loi/1erepartieUP.pdf",
    fetchedAt: "2026-11-27T23:00:42.495749+00:00",
  },
  {
    id: "demo-report-committee-51-17",
    chamberCode: "representants",
    chamberAr: "مجلس النواب",
    chamberFr: "Chambre des représentants",
    reportKind: "committee",
    titleAr:
      "مقترح قانون-إطار يقضي بتتميم المادة 59 من القانون –الإطار رقم 51.17 يتعلق بمنظومة التربية والتكوين والبحث العلمي - تقرير اللجنة في القراءة الأولى",
    titleFr: null,
    sectionLabelAr: null,
    committeeNameAr: null,
    publishedDate: null,
    bill: null,
    document: {
      role: "committee_report",
      labelAr: "S45C-925070410390_2.pdf",
      labelFr: "S45C-925070410390_2.pdf",
      sourceUrl:
        "https://www.chambredesrepresentants.ma/sites/default/files/loi/S45C-925070410390_2.pdf",
    },
    sourceUrl:
      "https://www.chambredesrepresentants.ma/sites/default/files/loi/S45C-925070410390_2.pdf",
    fetchedAt: "2026-11-27T23:00:42.495749+00:00",
  },
  {
    id: "demo-report-activity-ar",
    chamberCode: "conseillers",
    chamberAr: "مجلس المستشارين",
    chamberFr: "Chambre des conseillers",
    reportKind: "activity",
    titleAr: "العربية",
    titleFr: null,
    sectionLabelAr: "حصيلة مجلس المستشارين 2024 ـ 2025",
    committeeNameAr: null,
    publishedDate: null,
    bill: null,
    document: {
      role: "activity_report",
      labelAr:
        "%D8%A7%D9%84%D9%85%D9%84%D8%AE%D8%B5%20%D8%A7%D9%84%D8%AA%D9%86%D9%81%D9%8A%D8%B0%D9%8A%20%D8%A8%D8%A7%D9%84%D9%84%D8%BA%D8%A9%20%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9.pdf",
      labelFr:
        "%D8%A7%D9%84%D9%85%D9%84%D8%AE%D8%B5%20%D8%A7%D9%84%D8%AA%D9%86%D9%81%D9%8A%D8%B0%D9%8A%20%D8%A8%D8%A7%D9%84%D9%84%D8%BA%D8%A9%20%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9.pdf",
      sourceUrl:
        "https://chambredesconseillers.ma/docs/hassila_gov/2024-2025/%D8%A7%D9%84%D9%85%D9%84%D8%AE%D8%B5%20%D8%A7%D9%84%D8%AA%D9%86%D9%81%D9%8A%D8%B0%D9%8A%20%D8%A8%D8%A7%D9%84%D9%84%D8%BA%D8%A9%20%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9.pdf",
    },
    sourceUrl:
      "https://chambredesconseillers.ma/docs/hassila_gov/2024-2025/%D8%A7%D9%84%D9%85%D9%84%D8%AE%D8%B5%20%D8%A7%D9%84%D8%AA%D9%86%D9%81%D9%8A%D8%B0%D9%8A%20%D8%A8%D8%A7%D9%84%D9%84%D8%BA%D8%A9%20%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9.pdf",
    fetchedAt: "2026-11-27T23:04:20.879581+00:00",
  },
  {
    id: "demo-report-activity-zgh",
    chamberCode: "conseillers",
    chamberAr: "مجلس المستشارين",
    chamberFr: "Chambre des conseillers",
    reportKind: "activity",
    titleAr: "الأمازيغية",
    titleFr: null,
    sectionLabelAr: "حصيلة مجلس المستشارين 2024 ـ 2025",
    committeeNameAr: null,
    publishedDate: null,
    bill: null,
    document: {
      role: "activity_report",
      labelAr:
        "%D8%A7%D9%84%D9%85%D9%84%D8%AE%D8%B5%20%D8%A7%D9%84%D8%AA%D9%86%D9%81%D9%8A%D8%B0%D9%8A%20%D8%A8%D8%A7%D9%84%D9%84%D8%BA%D8%A9%20%D8%A7%D9%84%D8%A3%D9%85%D8%A7%D8%B2%D9%8A%D8%BA%D9%8A%D8%A9.pdf",
      labelFr:
        "%D8%A7%D9%84%D9%85%D9%84%D8%AE%D8%B5%20%D8%A7%D9%84%D8%AA%D9%86%D9%81%D9%8A%D8%B0%D9%8A%20%D8%A8%D8%A7%D9%84%D9%84%D8%BA%D8%A9%20%D8%A7%D9%84%D8%A3%D9%85%D8%A7%D8%B2%D9%8A%D8%BA%D9%8A%D8%A9.pdf",
      sourceUrl:
        "https://chambredesconseillers.ma/docs/hassila_gov/2024-2025/%D8%A7%D9%84%D9%85%D9%84%D8%AE%D8%B5%20%D8%A7%D9%84%D8%AA%D9%86%D9%81%D9%8A%D8%B0%D9%8A%20%D8%A8%D8%A7%D9%84%D9%84%D8%BA%D8%A9%20%D8%A7%D9%84%D8%A3%D9%85%D8%A7%D8%B2%D9%8A%D8%BA%D9%8A%D8%A9.pdf",
    },
    sourceUrl:
      "https://chambredesconseillers.ma/docs/hassila_gov/2024-2025/%D8%A7%D9%84%D9%85%D9%84%D8%AE%D8%B5%20%D8%A7%D9%84%D8%AA%D9%86%D9%81%D9%8A%D8%B0%D9%8A%20%D8%A8%D8%A7%D9%84%D9%84%D8%BA%D8%A9%20%D8%A7%D9%84%D8%A3%D9%85%D8%A7%D8%B2%D9%8A%D8%BA%D9%8A%D8%A9.pdf",
    fetchedAt: "2026-11-27T23:04:20.879581+00:00",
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
