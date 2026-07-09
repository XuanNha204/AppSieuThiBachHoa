import { CatPaw } from "./cat-paw";
import { CircleStack } from "./circle-stack";
import { Fillter } from "./fillter";

export const Figma = { fillter: Fillter, "circle.stack": CircleStack , 'cat-paw': CatPaw};

export type FigmaIconName = keyof typeof Figma;
