import { addWords } from "./index.js";
import words from "./en.staff.js";

// Importing this file adds the staff wording to t(). Only /admin imports it (StaffShell).
addWords(words);
