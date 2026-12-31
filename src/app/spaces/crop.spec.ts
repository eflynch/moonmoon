import { cropSizes } from './crop';

it('copies the chosen part at full size', () => {
  expect(cropSizes({ x: 25, y: 10, width: 50, height: 80 }, 1000, 500)).toEqual({
    sx: 250, sy: 50, sw: 500, sh: 400, dw: 500, dh: 400,
  });
});

it('shrinks huge pictures, keeping their shape', () => {
  expect(cropSizes({ x: 0, y: 0, width: 100, height: 100 }, 4800, 2400)).toMatchObject({ dw: 2400, dh: 1200 });
});

it('stays inside the picture and never gets empty', () => {
  const { sx, sw, sh } = cropSizes({ x: 99.9, y: 0, width: 0.2, height: 0 }, 300, 300);
  expect(sx + sw).toBeLessThanOrEqual(301);
  expect([sw, sh]).toEqual([1, 1]);
});
