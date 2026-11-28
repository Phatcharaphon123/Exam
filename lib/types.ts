export type Subject = "th" | "en" | "law";
export type SubjectFilter = Subject | "all";
export type YearFilter = "all" | number; // 0 = ชุดฝึก

export interface Topic {
  id: number;
  name: string;
  subject: Subject;
}

export interface Question {
  id: number; // ไม่ซ้ำกันทั้งชุด
  topicId: number;
  year: number; // ปีข้อสอบ (0 = ชุดฝึก)
  number?: number; // เลขข้อในชุดข้อสอบ
  round?: number | string; // รอบสอบ
  context: string[]; // บริบท/บทอ่าน/ตาราง (ทีละบรรทัด)
  text: string; // โจทย์
  options: string[];
  answerIndex: number; // ตำแหน่งตัวเลือกที่ถูก
  answerText: string; // ข้อความของคำตอบที่ถูก
  steps: string[]; // ขั้นตอนอธิบาย
}

/** ข้อสอบ (ไม่มีเฉลย) ตามไฟล์ public/data/exam.json */
export type ExamQuestion = Omit<Question, "answerIndex" | "answerText" | "steps">;

/** เฉลยของแต่ละข้อ ตามไฟล์ public/data/answers.json (key = id ของข้อสอบ) */
export interface AnswerKey {
  answerIndex: number;
  answerText: string;
  steps: string[];
}
export type AnswerMap = Record<number, AnswerKey>;

export interface Dataset {
  topics: Topic[];
  questions: Question[];
}

export interface DayLog {
  a: number; // จำนวนที่ตอบ
  c: number; // จำนวนที่ตอบถูก
}

/**
 * ความคืบหน้าที่เก็บใน localStorage และไฟล์สำรอง
 * ชื่อฟิลด์ยังคงเดิมโดยตั้งใจ เพื่อให้ข้อมูลเก่า/ไฟล์สำรองจากเวอร์ชันก่อนยังใช้ได้
 */
export interface Progress {
  xp: number;
  best: number; // คอมโบสูงสุด
  ok: Record<number, number>; // question id -> จำนวนครั้งที่ตอบถูก
  bad: number[]; // question id ที่ยังพลาดอยู่
  day: string; // วันที่เล่นล่าสุด (YYYY-MM-DD)
  days: number; // ไฟต่อเนื่อง
  bestDays: number;
  log: Record<string, DayLog>;
  ts: number;
  snd: boolean; // เปิดเสียง
  played: number;
}

export type StudyMode = "mixed" | "lives" | "timed" | "review" | "topic";

export interface GameSession {
  mode: StudyMode;
  topicId?: number;
  questions: Question[];
  index: number;
  correctCount: number;
  combo: number;
  maxCombo: number;
  lives: number;
  xp: number;
  wrongIds: number[];
  isFlashcard: boolean;
  pickedIndex: number | null; // null = ยังไม่ตอบ, -1 = หมดเวลา
  isFlipped: boolean;
}
