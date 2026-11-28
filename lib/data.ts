import type { AnswerMap, Dataset, ExamQuestion, Question, Topic } from "./types";

async function fetchJSON<T>(basePath: string, file: string): Promise<T> {
  const res = await fetch(`${basePath}/data/${file}`);
  if (!res.ok) throw new Error(`โหลด ${file} ไม่สำเร็จ (${res.status})`);
  return (await res.json()) as T;
}

/** โหลดหัวข้อ + ข้อสอบ + เฉลย แล้วรวมเป็น Dataset (ตรวจว่าทุกข้อมีเฉลยที่ถูกต้อง) */
export async function loadDataset(basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? ""): Promise<Dataset> {
  const [topics, exam, answers] = await Promise.all([
    fetchJSON<Topic[]>(basePath, "topics.json"),
    fetchJSON<ExamQuestion[]>(basePath, "exam.json"),
    fetchJSON<AnswerMap>(basePath, "answers.json"),
  ]);
  const questions: Question[] = [];
  for (const item of exam) {
    const key = answers[item.id];
    if (!key || !Number.isInteger(key.answerIndex) || key.answerIndex < 0 || key.answerIndex >= item.options.length) {
      console.warn(`ข้ามข้อ ${item.id}: ไม่มีเฉลยหรือเฉลยไม่ถูกต้อง`);
      continue;
    }
    questions.push({ ...item, ...key });
  }
  if (!questions.length) throw new Error("ไม่มีข้อสอบที่ใช้งานได้");
  return { topics, questions };
}
