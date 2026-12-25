import { labelFromFile, planDrop, unnamed } from "./dropFiles.js";

test("BLD-14: names come from the file names, tidied up", () => {
  const cases = {
    "red_apple-2.jpg": "Red apple",
    "giraffe.PNG": "Giraffe",
    "Our school bus.jpeg": "Our school bus",
    "redApple.webp": "Red apple",
    "cat (1).jpg": "Cat",
    "cow - copy.png": "Cow",
    "C:\\photos\\milk.jpg": "Milk",
    "7.png": "7",
    "Room 7.jpg": "Room 7",
    "ñandú.jpg": "Ñandú",
    "ng'ombe.jpg": "Ng'ombe",
  };
  for (const [file, label] of Object.entries(cases)) expect([file, labelFromFile(file)]).toEqual([file, label]);
  expect(labelFromFile(`${"very long name ".repeat(9)}.jpg`).length).toBeLessThanOrEqual(40);
});

test("BLD-14: camera and chat names are left for the grown-up", () => {
  for (const f of [
    "IMG_4021.jpg", "IMG_4021 (2).jpg", "DSC00123.JPG", "DSCN0042.jpg", "PXL_20261224_101500123.jpg", "20261224_101500.jpg",
    "IMG-20261224-WA0003.jpg", "WhatsApp Image 2026-12-24 at 10.15.00.jpeg", "Screenshot 2026-12-24 101500.png", "image.png",
    "image1.png", "download (3).jpg", "a7f3c91be02d.jpg", "3f2b8c1e-77aa-4d2e-9b1c-0a1b2c3d4e5f.png", "", ".jpg",
  ])
    expect([f, labelFromFile(f)]).toEqual([f, ""]);
});

test("BLD-14: images only, in number order, as many as fit in 12 cards", () => {
  const f = (name, type = "image/jpeg") => ({ name, type });
  const plan = planDrop([f("10.jpg"), f("2.jpg"), f("notes.txt", "text/plain"), f("logo.svg", "image/svg+xml"), f("a.heic", "")], 0);
  expect(plan.take.map((x) => x.name)).toEqual(["2.jpg", "10.jpg", "a.heic"]);
  expect([plan.left, plan.notImages]).toEqual([0, 2]);
  const many = planDrop(Array.from({ length: 10 }, (_, i) => f(`${i}.jpg`)), 5);
  expect([many.take.length, many.left]).toEqual([7, 3]);
  expect(planDrop([f("a.jpg")], 12)).toMatchObject({ take: [], left: 1 });
  expect(unnamed([{ label: "Cat" }, { label: " " }, {}])).toBe(2);
});
