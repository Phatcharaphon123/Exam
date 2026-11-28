// แยก data/source/questions.json -> public/data/{topics,exam,answers}.json
// รัน: node scripts/split-questions.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const source = JSON.parse(readFileSync("data/source/questions.json", "utf8"));
mkdirSync("public/data", { recursive: true });

const exam = [];
const answers = {};
const seenIds = new Set();
for (const question of source.questions) {
  if (seenIds.has(question.id)) throw new Error(`id ซ้ำ: ${question.id}`);
  seenIds.add(question.id);
  const { answerIndex, answerText, steps, ...examPart } = question; // ข้อสอบ = ทุกฟิลด์ยกเว้นเฉลย
  if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= question.options.length) {
    throw new Error(`เฉลยผิดช่วง ข้อ ${question.id}`);
  }
  exam.push(examPart);
  answers[question.id] = { answerIndex, answerText, steps };
}
const write = (file, data) => writeFileSync(`public/data/${file}`, JSON.stringify(data));
write("topics.json", source.topics);
write("exam.json", exam);
write("answers.json", answers);
console.log(`topics ${source.topics.length}, ข้อสอบ ${exam.length}, เฉลย ${Object.keys(answers).length}`);
