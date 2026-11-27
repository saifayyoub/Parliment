export type SourceMeta = {
  sourceUrl: string;
  fetchedAt: string;
  sha256?: string;
};

export type LinkedDocument = {
  role: "minutes" | "agenda" | "gazette_pdf" | "other";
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

export type SearchRecord = {
  id: string;
  type: "sitting" | "question" | "gazette";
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
