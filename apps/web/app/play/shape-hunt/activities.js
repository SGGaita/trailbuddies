export const shapes = {
  circle: { name: "circle", feature: "It is round and has no corners." },
  rectangle: { name: "rectangle", feature: "It has four straight sides and four square corners." },
};

export const streetObjects = [
  { id: "wheel", shape: "circle", name: "Bus wheel", left: 26, top: 73 },
  { id: "sign", shape: "circle", name: "Road sign", left: 87, top: 41 },
  { id: "window", shape: "rectangle", name: "House window", left: 53, top: 33 },
];

export const levels = [
  {
    id: "seedling",
    name: "Seedling",
    action: "Match a shape",
    rounds: [
      { shape: "circle", prompt: "Which picture has a circle?" },
      { shape: "rectangle", prompt: "Which picture has a rectangle?" },
    ],
  },
  {
    id: "sprout",
    name: "Sprout",
    action: "Search the street",
    rounds: [{ shape: "circle", prompt: "Find two circles on the street.", scene: true }],
  },
  {
    id: "explorer",
    name: "Explorer",
    action: "Tap and trace",
    rounds: [
      {
        shape: "rectangle",
        prompt: "How can you tell this window is a rectangle?",
        trace: true,
      },
    ],
  },
];
