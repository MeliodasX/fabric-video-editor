export type Shape = { name: string; file: string };

const shape = (name: string, file: string): Shape => ({ name, file: `/shapes/${file}Element.svg` });

export const SHAPES: Shape[] = [
  shape("Line", "line"),
  shape("Square", "square"),
  shape("Rounded square", "roundedSquare"),
  shape("Triangle", "triangle"),
  shape("Pentagon", "pentagon"),
  shape("Hexagon", "hexagon"),
  shape("Octagon", "octagon"),
  shape("Circle", "circle"),
  shape("Seven-point star", "sevenStar"),
  shape("Ten-point star", "tenStar"),
  shape("Twelve-point star", "twelveStar"),
  shape("Sixteen-point star", "sixteenStar"),
  shape("Twenty-four-point star", "twentyFourStar"),
  shape("Thirty-two-point star", "thirtyTwoStar"),
];
