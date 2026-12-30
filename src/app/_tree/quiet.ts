import { createContext } from "react";

// Cards call this with true while one of their own pop-ups (the wars
// list) is open, so the tree's docked quick-look card steps aside.
export const QuietContext = createContext<(quiet: boolean) => void>(() => {});

// A "+3 more children" chip calls this with the card's id: the canvas
// switches to everyone and flies to that card.
export const ShowAllContext = createContext<(id: string) => void>(() => {});

// A chapter's "Take the tour" button calls this with the chapter's id: the
// canvas walks that chapter stop by stop.
export const TourContext = createContext<(chapterId: string) => void>(() => {});
