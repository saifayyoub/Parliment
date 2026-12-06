export type SourceMeta = {
  sourceUrl: string;
  fetchedAt: string;
  sha256?: string;
};

export type LinkedDocument = {
  role:
    | "minutes"
    | "agenda"
    | "gazette_pdf"
    | "bill_text"
    | "committee_report"
    | "activity_report"
    | "thematic_report"
    | "other";
  labelAr: string;
  labelFr: string;
  sourceUrl: string;
};

export type SittingRecord = SourceMeta & {
  id: string;
  chamberCode: "representants" | "conseillers";
  chamberAr: string;
  chamberFr: string;
  legislatureAr: string | null;
  legislativeYearAr: string | null;
  sessionAr: string | null;
  kind: string;
  officialNumber: number | null;
  sittingDate: string | null;
  titleAr: string | null;
  titleFr: string | null;
  agendaTextAr: string | null;
  presidingOfficer: string | null;
  secretary: string | null;
  voteResult: string | null;
  documents: LinkedDocument[];
};

export type QuestionRecord = SourceMeta & {
  id: string;
  chamberCode: "representants" | "conseillers";
  chamberAr: string;
  chamberFr: string;
  questionType: "oral" | "written" | "monthly_oral";
  officialNumber: number | null;
  subjectAr: string | null;
  bodyAr: string | null;
  askedDate: string | null;
  answerDate: string | null;
  answerTextAr: string | null;
  status: "answered" | "unanswered" | "unknown";
  ministry: string | null;
  groupAr: string | null;
};

export type GazetteRecord = SourceMeta & {
  id: string;
  chamberCode: "representants" | "conseillers";
  chamberAr: string;
  chamberFr: string;
  issueNumber: number;
  publishedDate: string | null;
  indexTextAr: string | null;
  document: LinkedDocument | null;
};

export type BillRecord = SourceMeta & {
  id: string;
  chamberCode: "representants" | "conseillers";
  chamberAr: string;
  chamberFr: string;
  billNumberAr: string | null;
  titleAr: string | null;
  titleFr: string | null;
  origin: string | null;
  stageLabelAr: string | null;
  documents: LinkedDocument[];
};

export type LinkedBill = {
  id: string;
  billNumberAr: string | null;
  titleAr: string | null;
  titleFr: string | null;
};

export type ReportKind = "committee" | "activity" | "other";

export type ReportRecord = SourceMeta & {
  id: string;
  chamberCode: "representants" | "conseillers";
  chamberAr: string;
  chamberFr: string;
  reportKind: ReportKind;
  titleAr: string | null;
  titleFr: string | null;
  sectionLabelAr: string | null;
  committeeNameAr: string | null;
  publishedDate: string | null;
  bill: LinkedBill | null;
  document: LinkedDocument | null;
};

export type BillDetail = BillRecord & {
  reports: ReportRecord[];
  isDemo: boolean;
};

export type ReportDetail = ReportRecord & {
  isDemo: boolean;
};

export type SearchRecord = {
  id: string;
  type: "sitting" | "question" | "gazette" | "bill" | "report";
  labelAr: string;
  labelFr: string;
  hrefSuffix: string;
  sourceUrl: string;
  fetchedAt: string;
};

export type DataResult<T> = {
  items: T[];
  isDemo: boolean;
};
