import * as T from 'three'
import { V, random, clamp } from '../sim/common'
import { ground, shore, Weather, nestY, lightX, lightS } from '../sim/coast'
import { objects, location, Prop } from '../sim/props'
import { snack, jumbo } from '../sim/course'
import { breeze, foam } from './life'
import { Shapes, colors } from './shape'
import { tricks } from './tricks'
import type { Game } from '../sim/game'

const { white, red, lemon, orange, sea, navy, wood, blue } = colors
const az = 0x5cbed3,
  stone = 0xcd9975,
  oak = 0x84533f,
  green = 0x488339,
  black = 0x233842
const sails = [0xd52e20, lemon, sea, 0x3f92cd, 0xfc7738, 0xff5784, white]
const stucco = [0xffe6bc, 0xf5aa7d, 0xffd886, 0xf9f0e0, 0xf28b64, 0xffebc7, 0xa1d7cb]
const randColor = (arr: number[], n: number) => arr[Math.floor(n * arr.length) % arr.length]
const pos = new V(),
  wind = new V()
const tau = Math.PI * 2
function building(b: Shapes, o: Prop, detail: boolean) {
  const { x, y, w, h, l, n } = o,
    z = -o.s,
    top = y + h / 2
  const big = o.k === 'hotel',
    col = big ? randColor([white, 0xffe4c0, 0xffc994, 0xf5f4ef], n) : randColor(stucco, n)
  b.add('cube', col, x, y, z, w, h, l)
  if (big) {
    for (let i = 0; i < h / 3.6; i++) {
      const floor = top - i * 3.6
      b.add(
        'cube',
        randColor([0x46789b, 0x44a8b4, 0x2d5269, 0x497584], n),
        x - 0.12,
        floor - 1.25,
        z,
        w,
        2.52,
        l + 0.1,
      )
      b.add('cube', col, x - 0.75, floor, z, w + 1, 0.72, l + 1.6)
      if (detail) {
        b.add(
          'cube',
          randColor([az, 0x318c9d, 0x79aab5, 0x83bac9], n),
          x - w / 2 - 1.04,
          floor + 0.85,
          z,
          0.25,
          1.19,
          l + 1.54,
        )
        for (let j = -3; j <= 3; j++)
          if (Math.sin(n * 328 + j * 39 + i * 51) > 0.6) {
            b.add(
              'cube',
              randColor([red, lemon, colors.sea, 0xfc8157], n + j + 3),
              x - w / 2 - 1.23,
              floor + 0.76,
              z + j * 5.75,
              0.08,
              1.41,
              1.13,
            )
            b.add('cube', white, x - w / 2 - 1.28, floor + 0.34, z + j * 5.75, 0.03, 0.13, 1.13)
          }
      }
    }
    for (let j = -3; j <= 3; j++) b.add('cube', col, x - w / 2 - 0.3, y, z + j * 6, 0.54, h, 0.56)
    for (const side of [-1, 1]) b.add('cube', col, x + w * 0.44 * side, y, z, w * 0.12, h + 0.8, l + 1.46)
    if (detail)
      for (let k = -2; k <= 2; k++) b.add('cube', col, x + w * 0.134 * k, y, z, w * 0.03, h, l + 0.36)
    b.add('cube', 0xf7c883, x, top + 1.8, z, w * 0.71, 3.6, l * 0.7)
    b.add('cube', blue, x, top + 3.8, z, w * 0.69, 0.34, l * 0.67)
    for (const end of [-1, 1]) {
      b.add('pole', white, x - w * 0.5, top + 3, z + end * 18, 0.17, 6, 0.17)
      b.add('ball', lemon, x - w * 0.5, top + 6, z + end * 18, 0.34)
    }
  } else {
    const roof = randColor([0xbf5b3e, 0xb84f30, 0xd46444, 0xe18055, 0xba5344], n)
    b.add('cube', white, x, top - 0.33, z, w + 0.36, 0.57, l + 0.47)
    for (const side of [-1, 1])
      b.add('cube', roof, x + side * w * 0.25, top + 0.65, z, w * 0.6, 0.84, l + 0.84, 0, 0, -side * 0.31)
    if (detail) {
      for (let i = 0; i < Math.floor(h / 3.82); i++)
        for (let j = -1; j <= 1; j++) {
          const yy = top - 1.7 - i * 4
          b.add('cube', n > 0.54 ? 0x264857 : 0x287477, x + j * w * 0.26, yy, z + l * 0.5, 1.43, 2.09, 0.24)
          b.add('cube', navy, x - w * 0.5, yy, z + j * l * 0.28, 0.22, 2.05, 1.31)
          b.add('cube', white, x + j * w * 0.26, yy - 1, z + l * 0.5, 2, 0.27, 0.65)
          b.add('cube', 0xf3ebe0, x - w * 0.51, yy - 1.02, z + j * l * 0.28, 0.68, 0.2, 1.98)
          for (const side of [-1, 1])
            b.add(
              'cube',
              n > 0.56 ? 0x236662 : 0x497384,
              x + j * w * 0.26 + side * 1.05,
              yy,
              z + l * 0.5,
              0.54,
              2.15,
              0.23,
            )
        }
      b.add('cube', col, x + w * 0.26, top + 1, z - l * 0.27, 0.96, 4, 1.22)
      b.add('cube', white, x + w * 0.26, top + 3, z - l * 0.27, 1.4, 0.32, 1.69)
      const low = y - h * 0.5
      b.add('cube', navy, x - w * 0.5, low + 1.5, z, 0.31, 3, l * 0.78)
      b.add('cube', white, x - w * 0.5 - 0.85, low + 3.33, z, 2.77, 0.16, l * 0.91, 0, 0, 0.31)
      for (let i = -5; i <= 5; i += 2)
        b.add(
          'cube',
          n > 0.5 ? sea : red,
          x - w * 0.5 - 0.85,
          low + 3.33,
          z + i * l * 0.075,
          2.79,
          0.19,
          l * 0.082,
          0,
          0,
          0.31,
        )
      b.add('cube', col, x, low + 0.5, z, w + 0.08, 1, l + 0.1)
      for (let i = 0; i < Math.floor((h - 1) / 4); i++) {
        b.add('cube', white, x - w * 0.5 - 0.37, top - 3 - i * 4, z, 1.18, 0.2, l * 0.8)
        b.add('cube', 0x384749, x - w * 0.5 - 0.93, top - 2.2 - i * 4, z, 0.072, 0.095, l * 0.8)
        for (let j = -3; j <= 3; j++)
          b.add('cube', 0x384749, x - w * 0.5 - 0.93, top - 2.6 - i * 4, z + j * l * 0.13, 0.06, 0.93, 0.071)
      }
    }
  }
}
function staticProp(b: Shapes, o: Prop, detail: boolean) {
  const { x, y, w, h, l, n, k } = o,
    z = -o.s,
    base = y - h * 0.5,
    top = y + h * 0.5,
    C = randColor(sails, n)
  const color = n < 0.5 ? red : sea
  switch (k) {
    case 'net': {
      const horizontal = w > h
      for (let i = 0; i <= 14; i++) {
        const f = i / 14 - 0.5
        const edge = i === 0 || i === 14
        const d = edge ? 0.29 : 0.055
        const c = edge ? orange : navy
        b.add('cube', c, x, y, z + f * l, horizontal ? w : d, horizontal ? d : h, d)
        b.add('cube', c, x + (horizontal ? w * f : 0), y + (horizontal ? 0 : h * f), z, d, d, l)
        if (edge && horizontal)
          for (let j = 0; j < 10; j++)
            b.add('cube', j % 2 ? white : red, x + ((j - 4.5) * w) / 10, y, z + f * l, w / 10, 0.36, 0.32)
      }
      break
    }
    case 'raft': {
      b.add('cube', navy, x, y, z, w, h, l)
      for (let j = 0; j < 12; j++)
        b.add('cube', j % 2 ? az : 0x3198ac, x + ((j - 5.5) * w) / 12, top, z, w / 12, 0.048, l)
      for (const side of [-1, 1])
        for (let j = 0; j < 10; j++) {
          const d = ((j - 4.5) * w) / 10
          b.add('cube', j % 2 ? lemon : white, x + d, top, z + side * l * 0.49, w / 10, 0.28, 0.22)
          b.add('cube', j % 2 ? lemon : white, x + side * w * 0.49, top, z + d, 0.22, 0.28, l / 10)
        }
      break
    }
    case 'dome':
      b.add('cap', sea, x, base, z, w, h * 1.59, l)
      b.add('pole', white, x, base, z, w + 1, 1.3, l + 1)
      b.add('pole', lemon, x, top - 2, z, 0.64, 4, 0.64)
      b.add('ball', lemon, x, top, z, 1.26)
      for (const side of [-1, 1]) {
        b.add('pole', white, x, base - 3, z, 16.2, 1.3, 16.2)
        for (let i = -1; i <= 1; i++) {
          b.add('cube', navy, x + i * 4, base - 7, z + side * 8, 2, 5, 0.3)
          b.add('cube', navy, x + side * 8, base - 7, z + i * 4, 0.3, 5, 2)
        }
      }
      break
    case 'rope':
      b.add('cube', wood, x, y + 0.35, z, w, 0.045, 0.048)
      for (let j = 0; j < 27; j++) {
        b.add(
          'cone',
          j % 2 ? red : lemon,
          x - w * 0.49 + 0.707 * j,
          y + 0.02,
          z,
          0.61,
          0.78,
          0.06,
          0,
          0,
          Math.PI,
        )
        b.add('ball', 0xffee91, x - w * 0.49 + 0.707 * j + 0.35, y + 0.28, z, 0.145)
      }
      break
    case 'tower':
      for (const i of [-1, 1])
        for (const j of [-1, 1]) {
          b.add('pole', white, x + i * 1.78, base + 3.48, z + j * 1.88, 0.26, 7, 0.26)
          b.beam(white, x + i * 1.79, base + 0.2, z + j * 1.86, x - i * 1.79, base + 4.7, z + j * 1.86, 0.16)
        }
      b.add('cube', color, x, base + 5.35, z, 5.3, 0.54, 5.45)
      b.add('cube', white, x, base + 6.5, z - 0.45, 4.3, 1.9, 3.61)
      b.add('cube', 0x22435d, x, base + 8, z - 0.43, 4.35, 1.34, 3.74)
      for (let j = -2; j <= 2; j++) b.add('cube', white, x + j, base + 8, z + 1.42, 0.11, 1.4, 0.12)
      b.add('cube', color, x, top - 1.6, z, 5.5, 0.46, 5.46)
      for (const side of [-1, 1]) {
        b.beam(wood, x - 1.45 + side * 0.55, base, z + 3, x - 1.45 + side * 0.55, base + 5.5, z + 1.09, 0.12)
        b.add('cube', white, x + side * 2.5, base + 6.45, z, 0.08, 0.09, 5.34)
        for (let j = -2; j <= 2; j++)
          b.add('cube', white, x + side * 2.5, base + 5.94, z + j, 0.081, 1.13, 0.081)
      }
      b.add('halo', orange, x + 1.41, base + 6.63, z + 1.42, 1.17, 1.17, 2.8)
      b.add('cube', color, x, base + 6.5, z + 1.38, 1.15, 0.35, 0.065)
      b.add('cube', color, x, base + 6.5, z + 1.38, 0.35, 1.15, 0.065)
      b.beam(white, x, top - 2, z, x, top + 1.4, z, 0.08)
      for (let j = 0; j < 10; j++)
        b.add('cube', white, x - 1.45, base + 0.44 + j * 0.53, z + 2.9 - j * 0.19, 1, 0.13, 0.28)
      break
    case 'umbrella':
      b.add('pole', white, x, y, z, 0.07, h, 0.07)
      b.add('cone', C, x, top - 0.35, z, w, 0.66, w)
      b.add('cone', white, x, top - 0.247, z, w * 0.69, 0.54, w * 0.69)
      b.add('cone', C, x, top - 0.11, z, w * 0.37, 0.34, w * 0.37)
      if (detail) {
        for (let j = 0; j < 9; j++) {
          const a = (j * tau) / 9
          b.add(
            'stone',
            C,
            x + Math.sin(a) * 1.216,
            top - 0.67,
            z + Math.cos(a) * 1.216,
            0.875,
            0.245,
            0.236,
            0,
            a,
          )
        }
        b.add('cube', n > 0.5 ? az : 0xf6794e, x + 0.52, base + 0.017, z + 0.48, 1.05, 0.029, 2.15, 0, n * 5)
        b.add('ball', 0x9e7352, x + 0.41, base + 0.012, z + 0.28, 2.3, 0.02, 2.4)
      }
      break
    case 'palm':
      b.beam(wood, x - 0.36, base, z, x, top, z, w, 'taper')
      if (!detail) b.add('stone', green, x, top, z, 5, 2.8, 5)
      else for (let j = 0; j < 5; j++) b.add('pole', oak, x, top - 0.33 * j, z, w * 0.76, 0.14, w * 0.76)
      break
    case 'pine':
      b.add('pole', oak, x, y, z, w, h, w)
      for (let i = 0; i < 3; i++)
        b.add(
          'cone',
          i === 2 ? 0x43734c : 0x255b40,
          x,
          y + i * h * 0.13,
          z,
          h * (0.52 - 0.09 * i),
          h * 0.59,
          h * (0.52 - 0.09 * i),
        )
      break
    case 'rock':
    case 'stack':
    case 'arch': {
      const col = k === 'rock' ? 0xddaa79 : n > 0.5 ? 0xb4876b : 0x996c56
      b.add('stone', col, x, y, z, w * 1.19, h * 1.22, l * 1.16, n * 0.18, n, -n * 0.12)
      if (k === 'arch') {
        for (let i = -6; i <= 6; i++) {
          const size = 10 + 8 * Math.abs(i / 6)
          b.add(
            'stone',
            i % 2 ? stone : 0xd5a57e,
            x + i * 4.1,
            y + 0.25 - Math.abs(i) * 0.31,
            z + 0.42,
            10,
            size,
            19,
            0,
            i * 0.41,
          )
        }
      }
      if (k !== 'rock' && k !== 'arch') {
        b.add('stone', stone, x - w * 0.09, y + h * 0.28, z, w * 0.9, h * 0.59, l * 0.9, 0, n)
        b.add('stone', 0x768545, x - w * 0.14, top, z, w * 0.66, h * 0.12, l * 0.69, 0, n)
        for (let i = -1; i <= 1; i++)
          b.add(
            'stone',
            0x956d61,
            x + w * 0.29 * i,
            y - h * 0.21,
            z + l * 0.26,
            w * 0.51,
            h * (0.79 + 0.12 * i),
            l * 0.64,
            0.06,
            n + i,
          )
      }
      break
    }
    case 'house':
    case 'hotel':
      building(b, o, detail)
      break
    case 'flag':
      b.add('pole', white, x, y, z, w, h, w)
      break
    case 'deck':
      b.add('cube', 0x905343, x, y, z, w, h, l)
      b.add('cube', 0xba8355, x, top - 0.08, z, w + 0.14, 0.21, l + 0.09)
      if (detail && o.s > 7000) {
        const r = random(753)
        for (let i = 0; i < l / 0.56; i++)
          b.add(
            'cube',
            randColor([0xc28454, 0xc89163, 0xd59a66, 0xd59d71], r()),
            x,
            top + 0.026,
            z + l * 0.5 - i * 0.56,
            w,
            0.06,
            0.538,
          )
        for (const side of [-1, 1])
          for (let j = -4; j <= 4; j++)
            b.add('cube', white, -84 + side * 6.2, top + 0.063, z + j * 16, 0.12, 0.018, 16)
      }
      for (let i = -1; i <= 1; i++) b.add('cube', white, x, y - 0.34 * i, z, w + 0.12, 0.093, l + 0.15)
      break
    case 'post':
    case 'cable':
      b.add('cube', n < 0.02 || k === 'cable' ? 0xbd3c2f : n === 0.7 ? 0x888b80 : white, x, y, z, w, h, l)
      if (k === 'cable') b.add('ball', red, x, top, z, 1.16, 1.16, 1.16)
      break
    case 'awning':
      b.add('cube', red, x, y, z, w, h, l)
      // Face the valance towards the approach, under the cord of lights.
      for (let j = 0; j < Math.ceil(w / 0.8); j++) {
        const panel = w / Math.ceil(w / 0.8),
          xx = x - w * 0.5 + (j + 0.5) * panel
        b.add('cube', j % 2 ? red : white, xx, y, z + l * 0.5 + 0.38, panel + 0.005, h + 0.09, 0.16)
        b.add('ball', j % 2 ? red : white, xx, base, z + l * 0.5 + 0.38, panel + 0.03, 0.51, 0.16)
      }
      for (const dir of [-1, 1]) {
        b.add('cube', oak, x + dir * w * 0.5, base + 0.07, z, 0.17, 0.18, l)
        for (let i = 0; i < l; i += 2.1) {
          b.add('pole', navy, x + dir * w * 0.5, base - 0.19, z + l * 0.5 - i, 0.05, 0.29, 0.05)
          b.add('ball', 0xffe493, x + dir * w * 0.5, base - 0.36, z + l * 0.5 - i, 0.21)
        }
      }
      for (let j = 0; j < l; j += 1.1) b.add('cube', white, x, y, z + l / 2 - j, w + 0.02, h + 0.07, 0.53)
      if (w > l)
        for (let j = 0; j < w; j += 1.4) b.add('cube', red, x - w * 0.5 + j, y, z, 0.7, h + 0.12, l + 0.31)
      for (let j = 0; j < l; j += 1.1) {
        b.add('ball', white, x, y - h / 2, z + l * 0.5 - j, w + 0.17, 0.54, 0.58)
        b.add('ball', red, x, y - h / 2, z + l * 0.5 - j - 0.54, w + 0.13, 0.54, 0.54)
      }
      break
    case 'table':
      b.add('pole', oak, x, y, z, 0.12, h, 0.16)
      b.add('pole', white, x, top, z, w, 0.12, w)
      b.add('taper', 0xed4937, x, top - 0.226, z, w * 0.98, 0.398, w * 0.99)
      for (const side of [-1, 1]) {
        b.add('cube', oak, x, base + 0.48, z + side * 1.45, 0.77, 0.13, 0.75)
        b.add('cube', red, x, base + 0.77, z + side * 1.78, 0.75, 0.93, 0.15)
        for (const q of [-1, 1])
          b.add('pole', oak, x + q * 0.28, base + 0.225, z + side * 1.45, 0.086, 0.47, 0.46)
        b.add('pole', white, x, top + 0.091, z + side * 0.91, 0.54, 0.065, 0.54)
      }
      for (let i = 0; i < 5; i++)
        b.add(
          'pole',
          i % 2 ? red : az,
          x + Math.sin(i) * 0.6,
          top + 0.17,
          z + Math.cos(i) * 0.6,
          0.18,
          0.31,
          0.18,
        )
      break
    case 'beacon':
      b.add('stone', 0xa4755d, x, 1, z, 112, 27, 109)
      b.add('stone', 0x86a74e, x, 11, z, 77, 9, 79)
      for (let i = 0; i < 23; i++) {
        const a = (i * tau) / 23
        b.add(
          'stone',
          i % 3 ? stone : 0xa9694a,
          x + Math.cos(a) * 41,
          3,
          z + Math.sin(a) * 42,
          17,
          6 + (i % 5) * 2,
          16,
          0,
          a,
        )
      }
      for (let i = 0; i < 16; i++) {
        const a = (tau * i) / 16
        b.add('pole', navy, x + Math.cos(a) * 5.91, top - 6.5, z + Math.sin(a) * 5.91, 0.22, 2.3, 0.22)
      }
      b.add('halo', navy, x, top - 5.61, z, 12, 12, 11, Math.PI / 2)
      for (let j = 0; j < 5; j++)
        b.add('pole', j % 2 ? red : white, x, base + 4 + j * 7.53, z, w - j * 0.99, 7.62, w - j * 0.99)
      b.add('pole', black, x, top - 8, z, 13, 1.5, 13)
      b.add('pole', lemon, x, top - 4.2, z, 6.3, 6, 6.3)
      b.add('cone', red, x, top, z, 10, 4, 10)
      b.add('cube', white, x + 11, base + 3, z + 11, 14, 6, 15)
      b.add('cube', red, x + 11, base + 6, z + 11, 15, 1.4, 16)
      b.add('cube', navy, x + 11, base + 1.72, z + 18.56, 2, 3.45, 0.13)
      for (const sign of [-1, 1]) {
        b.add('cube', navy, x + 11 + sign * 4.25, base + 3, z + 18.56, 2.2, 2.4, 0.13)
        b.add('cube', white, x + 11 + sign * 4.25, base + 3, z + 18.67, 0.16, 2.43, 0.11)
        b.add('cube', navy, x + 3.23 * sign, top - 4.18, z, 0.36, 6, 0.31)
      }
      for (let i = 0; i < 5; i++)
        b.add('cube', navy, x, base + 4 + i * 7.53, z + 6 - i * 0.5, 1.26, 2.33, 0.26)
      b.add('pole', white, x + 15, base + 7, z + 9, 1.16, 4.5, 1.16)
      b.add('pole', red, x + 15, base + 9, z + 9, 1.47, 0.55, 1.47)
      break
    case 'ferris':
      for (const i of [-1, 1]) b.beam(white, x + i * 13, base, z, x, y, z, 1.39)
      b.add('halo', red, x, y, z, w, w, 7)
      break
    case 'truss':
      for (const i of [-1, 1]) {
        const j = (x + 99) / 5,
          hh = 13 + Math.sin((j + 1) * 0.55) * 3.8
        if (j < 18) {
          b.beam(red, x, top, z + i * 3, x + 5, hh, z + i * 3, 0.59)
          b.beam(white, x, top + 0.48, z + i * 3, x + 5, hh + 0.48, z + i * 3, 0.21)
        }
        b.beam(sea, x - 2, base, z + i * 3, x + 2, top, z + i * 3, 0.36)
        b.beam(white, x + 2, base, z + i * 3, x - 2, top, z + i * 3, 0.29)
      }
      b.add('cube', 0x612e2a, x, top - 0.04, z, 0.53, 0.38, 7.8)
      break
  }
}
function person(b: Shapes, x: number, y: number, z: number, n: number, t: number, hand?: V) {
  const skin = n < 0.2 ? 0x8b4e32 : n < 0.5 ? 0xb66b43 : 0xe7a172
  const step = Math.sin(t * 5 + n * 15) * 0.28
  b.add('pole', skin, x, y + 1.44, z, 0.148, 0.234, 0.148)
  b.add('ball', n < 0.65 ? 0x443022 : 0x905637, x, y + 1.619, z - 0.062, 0.359, 0.391, 0.27)
  if (hand) {
    for (const side of [-1, 1]) {
      b.add('ball', skin, x + 0.16 * side, y + 1.57, z, 0.052, 0.091, 0.069)
      b.add('ball', black, x + 0.078 * side, y + 1.636, z + 0.153, 0.153, 0.119, 0.071)
      b.add('ball', 0xfff8cc, x + 0.078 * side + 0.025, y + 1.66, z + 0.189, 0.026, 0.024, 0.018)
    }
    b.add('ball', 0x6f2e29, x, y + 1.524, z + 0.133, 0.071, 0.041, 0.019)
    b.add('pole', y > 2 ? 0x15506c : red, x, y + 1.773, z, 0.346, 0.063, 0.346)
  }
  const cloth = hand ? (y > 2 ? 0x15506c : 0xd73820) : randColor(sails, n)
  b.add('ball', skin, x, y + 1.61, z, 0.317, 0.385, 0.315)
  b.add('ball', hand ? white : 0x492b21, x, y + 1.739, z, 0.36, 0.22, 0.35)
  if (hand) {
    b.add('pole', y > 2 ? white : lemon, x, y + 1.72, z, 0.48, 0.054, 0.48)
    if (y > 2) {
      b.add('cube', navy, x, y + 1.74, z + 0.155, 0.235, 0.037, 0.084)
      b.add('ball', lemon, x, y + 1.783, z + 0.161, 0.054, 0.053, 0.054)
    }
    b.add('cube', 0x202332, x, y + 1.639, z + 0.13, 0.33, 0.072, 0.067)
    b.add('ball', skin, x, y + 1.58, z + 0.153, 0.064, 0.068, 0.064)
  }
  b.add('ball', cloth, x, y + 1.18, z, 0.49, 0.688, 0.33)
  b.add('taper', cloth, x, y + 1.11, z, 0.43, 0.49, 0.329)
  if (hand) {
    b.add('pole', white, x, y + 1.425, z, 0.22, 0.042, 0.205)
    if (y > 2) {
      for (const dir of [-1, 1])
        b.add('ball', red, x + 0.032 * dir, y + 1.369, z + 0.138, 0.096, 0.058, 0.042)
      for (let i = 0; i < 3; i++) b.add('ball', lemon, x, y + 1.26 - 0.09 * i, z + 0.176, 0.024)
    } else for (let j = 0; j <= 2; j++) b.add('pole', white, x, y + 1.02 + j * 0.103, z, 0.502, 0.037, 0.364)
  }
  b.add('cube', navy, x, y + 0.75, z, 0.397, 0.282, 0.32)
  for (const side of [-1, 1]) {
    b.beam(skin, x + side * 0.109, y + 0.74, z, x + side * 0.126, y + 0.047, z + side * step, 0.156, 'taper')
    b.add('ball', cloth, x + side * 0.187, y + 1.348, z, 0.211, 0.219, 0.211)
    b.add('ball', white, x + side * 0.126, y + 0.058, z + side * step + 0.04, 0.15, 0.117, 0.255)
    if (side === -1 && hand) {
      b.beam(skin, x - 0.16, y + 1.37, z, x - 0.55, y + 1.46, z, 0.15)
      b.beam(skin, x - 0.55, y + 1.46, z, hand.x, hand.y - 0.44, hand.z, 0.133)
      b.add('ball', skin, hand.x, hand.y - 0.435, hand.z, 0.217, 0.18, 0.192)
    } else {
      b.beam(skin, x + side * 0.203, y + 1.38, z, x + side * 0.36, y + 0.82, z - side * step, 0.128)
      b.add('ball', skin, x + side * 0.36, y + 0.82, z - side * step, 0.14, 0.18, 0.12)
    }
  }
}
function carton(b: Shapes, point: V, empty: boolean, large: boolean) {
  const { x, y, z } = point
  if (large) {
    b.add('cube', red, x - 0.66, y - 0.31, z, 1.66, 0.4, 0.3)
    b.add('cube', white, x - 0.66, y - 0.135, z, 1.68, 0.065, 0.31)
    for (const { x: offset, height } of jumbo) {
      b.add('cube', white, x + offset, y - 0.35, z + 0.155, 0.08, 0.27, 0.01)
      if (!empty) {
        b.add('cube', lemon, x + offset, y + (height - 0.11) / 2, z, 0.18, height + 0.25, 0.17)
        b.add(
          'cube',
          0xffe978,
          x + offset - 0.05,
          y + (height - 0.1) / 2,
          z + 0.086,
          0.04,
          height + 0.2,
          0.01,
        )
      }
    }
    return
  }
  b.add('cube', red, x, y - 0.324, z, 0.298, 0.278, 0.175)
  b.add('cube', white, x, y - 0.234, z, 0.31, 0.046, 0.181)
  for (const side of [-1, 1]) b.add('cube', white, x + 0.079 * side, y - 0.337, z, 0.032, 0.23, 0.181)
  if (!empty) {
    for (let i = -3; i <= 3; i++)
      b.add(
        'cube',
        i % 2 ? lemon : 0xffb616,
        x + 0.039 * i,
        y - 0.178 - 0.024 * Math.cos(i * 14),
        z + 0.028 * (i % 2),
        0.049,
        0.223,
        0.048,
        0.18 * Math.sin(i),
        0,
        -0.114 * i,
      )
    b.add('cube', 0xffd237, x, y - 0.05, z, 0.062, 0.255, 0.061, 0, 0, -0.08)
    b.add('cube', 0xfff2aa, x - 0.017, y - 0.05, z + 0.033, 0.021, 0.242, 0.012, 0, 0, -0.08)
  }
}
function moving(b: Shapes, o: Prop, t: number, weather: Weather, near: boolean) {
  const { k, n, h, w, l } = o
  const { x, y, z } = location(o, t, pos)
  const top = y + h * 0.5
  if (k === 'sail') {
    b.add('pole', white, x, top * 0.5, z, 0.19, h, 0.19)
    b.beam(wood, x, 4, z - 4, x, 4, z + 4, 0.21)
    for (let j = 0; j < 10; j++) {
      const len = 8.7 * (1 - j / 10)
      b.add(
        'cube',
        j % 5 === 0 ? 0xf97638 : white,
        x - 0.34 * Math.sin(j * 0.32),
        4.6 + j * 1.18,
        z + len * 0.14,
        0.2,
        1.25,
        len,
      )
    }
    b.add('cube', red, x, top, z + 0.87, 0.12, 1, 1.74)
  } else if (k === 'ferry') {
    b.add('taper', navy, x, 2.59, z, w, 5.4, l, 0, 0, Math.PI)
    b.add('cube', red, x, 1.1, z, w * 0.9, 0.83, l * 0.93)
    for (let j = 0; j < 3; j++) {
      b.add('cube', white, x, 5.9 + j * 2.6, z, 16 - j * 2, 3, 52 - 9 * j)
      b.add('cube', 0x306880, x, 6 + j * 2.6, z, 16.3 - j * 2, 1.01, 52.2 - 9 * j)
    }
    b.add('pole', orange, x, 12.4, z + 8, 4.78, 4.6, 4.78)
    b.add('pole', navy, x, 14.4, z + 8, 4.94, 0.92, 4.94)
    for (let i = 0; i < 15; i++) {
      const age = (i * 0.51 + t) % 7.65
      weather.sample(pos.set(x, 15 + age, z + 8), t, wind)
      b.add(
        'stone',
        i % 2 ? 0xd8d8d3 : 0xe6e7da,
        x + age * wind.x,
        15 + age * (1.5 + 0.6 * wind.y),
        z + 8 + age * (wind.z + 2),
        1.2 + Math.sin(0.4 * age) * 2.4,
      )
    }
  } else if (k === 'boat') {
    b.add('taper', white, x, y, z, w, h, l, 0.01, 0, Math.PI)
    b.add('taper', navy, x, y - 0.5, z, w * 0.9, 0.48, l * 0.91, 0, 0, Math.PI)
    b.add(
      'cube',
      randColor(sails, n > 0.05 ? n : Math.abs(Math.sin(o.s))),
      x,
      y + 1,
      z,
      w * 0.82,
      0.24,
      l * 0.77,
    )
    b.add('cube', white, x, y + 1.51, z + 1, w * 0.56, 1.02, l * 0.35)
    b.add('cube', navy, x, y + 1.79, z + 1, w * 0.58, 0.37, l * 0.36)
    if (near && n > 0.05) person(b, x + 0.65, top + 0.12, z - 2.6, n, t * 0.1)
    if (n > 0.05)
      for (const side of [-1, 1]) {
        const dx = Math.cos(n * 32 + t * 0.084)
        b.beam(0xd2f5e9, x + side * 1.15, 0.159, z, x + side * 3.1, 0.13, z - dx * 14, 0.44, 'cube', 0.06)
      }
  } else if (k === 'mast') {
    b.add('pole', white, x, y, z, w, h, l)
    b.beam(white, x, top, z, x, y - h / 2 + 1, z + 4, 0.047)
    b.add('cube', white, x, y - 4, z, 0.14, 0.16, 7)
  } else if (k === 'buoy') {
    b.add('taper', n < 0.5 ? red : 0x2cb26a, x, y, z, w, h, l)
    b.add('ball', white, x, top, z, 0.6)
  } else if (k === 'walker' && near) person(b, x, y - h * 0.5, z, n, t)
  else if (k === 'palm' && near) {
    weather.sample(pos, t, wind)
    for (let j = 0; j < 13; j++) {
      const a = j * 2.39 + n * 6,
        dx = Math.sin(a),
        dz = Math.cos(a),
        lift = 1.5 * Math.sin(j * 6.61) + wind.y * 0.39
      const c = randColor([0x246b36, 0x86a53b, 0x57942f, 0x307834], (j % 4) / 4),
        xx = x + dx * 1.76 + wind.x * 0.29,
        yy = top + 0.83 + lift * 0.64,
        zz = z + dz * 1.76
      b.beam(c, xx, yy, zz, x, top - 0.26, z, 0.64, 'taper', 0.34)
      const tx = x + dx * 3.98 + wind.x * 0.61,
        ty = top + lift - 0.98 + wind.y * 0.42,
        tz = z + dz * 3.98 + wind.z * 0.5
      b.beam(c, xx, yy, zz, tx, ty, tz, 0.72, 'cone', 0.36)
      if (j % 3 === 0) b.beam(c, xx, yy, zz, tx - dz * 0.57, ty - 0.26, tz + dx * 0.43, 0.45, 'cone', 0.12)
    }
  } else if (k === 'hotel') {
    // Pennants at the seaward edge use the air at roof height. A gust changes
    // their slope before it reaches the balconies farther down the coast.
    for (const sign of [-1, 1]) {
      const xx = x - w * 0.5,
        zz = z + sign * 18
      weather.sample(pos.set(xx, top + 5.4, zz), t, wind)
      for (let j = 0; j < 7; j++) {
        const q = j / 6
        const px = xx + q * wind.x * 1.53
        const py = top + 5.1 + q * (wind.y * 1.2 - 0.4) + 0.31 * q * Math.sin(6 * t - j + o.s)
        const pz = zz + q * (wind.z * 1.52 + 0.47 * Math.sin(5 * t - j))
        b.add(
          'cube',
          j === 2 || j === 5 ? white : sign < 0 ? red : lemon,
          px,
          py,
          pz,
          0.86,
          1.62 - 0.92 * q,
          0.16,
          0,
          0.1,
          wind.y * 0.2,
        )
      }
    }
  } else if (k === 'flag' || k === 'tower') {
    weather.sample(pos.set(x, top, z), t, wind)
    if (k === 'flag' && o.s > 4600 && o.s < 5300) {
      // Paired socks on either side of the river make lift and sink readable.
      let xx = x,
        yy = top,
        zz = z
      for (let i = 0; i < 7; i++) {
        const k = i / 7,
          dx = wind.x * 0.48,
          dy = wind.y * 0.81 - 0.12 + 0.19 * k * Math.sin(6 * t - i),
          dz = wind.z * 0.45 + 0.19 * k * Math.cos(4 * t - i)
        b.beam(i % 2 ? white : orange, xx, yy, zz, xx + dx, yy + dy, zz + dz, 1.61 - 0.78 * k)
        xx += dx
        yy += dy
        zz += dz
      }
      return
    }
    const yy = top + (k === 'tower' ? 1.37 : 0),
      col = k === 'flag' ? orange : n < 0.5 ? red : blue
    for (let j = 0; j < 6; j++) {
      const q = j / 6,
        px = x + q * clamp(wind.x + 0.89, 0.56, 3.45)
      b.add(
        'cube',
        j === 2 ? white : col,
        px,
        yy - 0.42 + q * (wind.y * 0.45 + 0.15 * Math.sin(t * 7 + j)),
        z + q * wind.z + 0.16 * q * Math.sin(t * 6 + j),
        0.59,
        0.93 - q * 0.37,
        0.064,
      )
    }
  } else if (k === 'ferris') {
    for (let i = 0; i < 16; i++) {
      const a = (i * tau) / 16 + t * 0.095,
        dx = 23 * Math.cos(a),
        dy = 23 * Math.sin(a)
      b.beam(white, x, y, z, x + dx, y + dy, z, 0.38)
      b.add('ball', sails[i % 7], x + dx, y + dy - 1.46, z, 3.94, 3.42, 3.98)
      b.add('cube', navy, x + dx, y + dy - 1, z, 3.61, 1.09, 3.78)
    }
  }
}
function garden(b: Shapes, id: number, near: boolean) {
  const r = random(id * 891 + 1194)
  if (id < 0 || (id >= 40 && id < 53)) return
  for (let j = 0; j < 20; j++) {
    const s = id * 100 + 5 * j,
      d = 61.5,
      x = shore(s) + d,
      xn = shore(s + 5) + d
    const xx = (x + xn) * 0.5,
      ang = Math.atan2(x - xn, 5)
    b.add('cube', 0xd9bf93, xx, 1.2, -s - 2.5, 9.3, 0.38, 5.45, 0, ang)
    b.add('cube', 0xf9e4b7, xx - 4.23, 1.37, -s - 2.5, 0.8, 0.56, 5.48, 0, ang)
    if (j % 5 === 0) {
      const h = 6 + r() * 5
      b.add('pole', oak, x + 4.17, 1 + h * 0.44, -s, 0.43, h, 0.43)
      b.add('pebble', 0x365e37, x + 4.17, 1 + h * 0.72, -s, 3.1, h * 1.54, 3.1)
      b.add('pebble', 0x50823d, x + 4.12, 1 + h * 1.03, -s, 2.75, h * 1.16, 2.76)
      if (near) {
        b.add('pole', navy, x - 3.58, 3.45, -s, 0.151, 4.43, 0.151)
        b.add('ball', white, x - 3.58, 5.75, -s, 0.72, 0.78, 0.72)
      }
    }
    const xx2 = x - 6 - r() * 3,
      hh = 1.4 + r() * 1.6
    for (let k = 0; k < 3; k++)
      b.add(
        'stone',
        randColor([0x486f29, 0x799532, 0x61832e, 0x307a40], r()),
        xx2 + 2 * r(),
        1.34 + hh * 0.17,
        -s + r() * 5,
        3 + r() * 2,
        hh,
        3 + 2 * r(),
        0,
        r(),
      )
    if (near && j % 3 === 1) {
      for (let k = 0; k < 11; k++)
        b.add(
          'stone',
          k % 3 ? 0xed5370 : 0xb12765,
          xx2 + 1.4 * r(),
          1.56 + hh * 0.41 + r() * 0.44,
          -s + 4 * r(),
          0.74,
          0.78,
          0.74,
        )
    }
  }
}
function nest(b: Shapes) {
  const r = random(38192)
  for (let j = 0; j < 460; j++) {
    const a = r() * tau,
      d = 0.09 + r() * 0.47
    b.add(
      'cube',
      randColor([0x966344, 0x774528, 0x643f2d, 0xd39d58, 0xcea26d], r()),
      Math.sin(a) * d,
      nestY - 0.32 + r() * 0.081 + d * 0.2,
      Math.cos(a) * d,
      0.007 + r() * 0.018,
      0.016,
      0.08 + r() * 0.31,
      r() * 0.28,
      a + 1.57 + r() * 0.74,
      r() * 0.5,
    )
  }
  for (let j = 0; j < 1350; j++) {
    const x = r() * 13 - 6.5,
      s = r() * 4.4 - 3.38
    if (Math.hypot(x, s) < 0.78 || (Math.abs(x) < 0.86 && s < 0)) continue
    const y = ground(x, s)
    if (j % 7 === 0)
      b.add(
        'stone',
        r() > 0.4 ? 0xd9ad85 : 0x9e7763,
        x,
        y - 0.07,
        -s,
        0.31 + r() * 0.72,
        0.18 + r() * 0.26,
        0.48 + r() * 0.7,
        0,
        r() * 3,
      )
    else {
      const h = 0.083 + r() ** 2 * 0.3
      b.add(
        'cone',
        randColor([0x6c7e2a, 0xc4ba4a, 0x8f9636, 0xaba744], r()),
        x,
        y + h * 0.42,
        -s,
        0.012 + r() * 0.023,
        h,
        0.039,
        r() * 0.79,
        0,
        -r() * 0.91,
      )
      if (j % 9 === 0) {
        const px = x + 0.063,
          py = y + h * 0.78,
          c = j % 3 === 0 && r() > 0.45 ? white : 0xffbb11
        b.beam(0x849129, x, y, -s, px, py, -s, 0.008)
        for (let k = 0; k < 5; k++)
          b.add(
            'stone',
            c,
            px + 0.031 * Math.cos(k * 1.2566),
            py,
            -s + 0.031 * Math.sin(k * 1.2566),
            0.049,
            0.027,
            0.051,
          )
        b.add('stone', c === white ? lemon : 0xb8531e, px, py + 0.009, -s, 0.029, 0.029, 0.026)
      }
    }
  }
}
const kinetic = new Set([
  'walker',
  'boat',
  'buoy',
  'mast',
  'tower',
  'palm',
  'flag',
  'ferris',
  'sail',
  'ferry',
  'hotel',
])
type Cell = { shapes: Shapes; near: boolean; actors: Prop[] }
export class Scenery {
  chunks = new Map<number, Cell>()
  live: Shapes
  private beam = new T.Mesh(
    new T.CylinderGeometry(1.23, 9.8, 112, 26, 1, true).translate(0, -56, 0).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `varying float intensity;
    void main(){
     intensity=uv.y*uv.y;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
      fragmentShader: `varying float intensity;
    void main(){gl_FragColor=vec4(1.,.82,.37,.26*intensity);}`,
    }),
  )
  constructor(public scene: T.Scene) {
    this.live = new Shapes(scene, true)
    this.beam.position.set(lightX, 56.84, -lightS)
    scene.add(this.beam)
  }
  populate(id: number, near: boolean) {
    const b = new Shapes(this.scene),
      actors: Prop[] = []
    garden(b, id, near)
    if (id === 0) nest(b)
    for (const o of objects(id)) {
      if (kinetic.has(o.k) || o.k === 'stack' || o.k === 'rock') actors.push(o)
      staticProp(b, o, near)
    }
    const rand = random(4548 + id * 277)
    for (let i = 0; i < 88; i++) {
      const s = id * 100 + rand() * 100,
        d = 100 + rand() * 310,
        x = shore(s) + d
      const h = 7 + rand() * 14
      b.add(
        'stone',
        randColor([0x3c6e40, 0x5e8648, 0x859644, 0x335f37], rand()),
        x,
        ground(x, s) + h * 0.12,
        -s,
        h * 1.7,
        h,
        h * 1.7,
      )
    }
    if (id === 38)
      for (let j = -37; j < 37; j++)
        for (const side of [-1, 1]) {
          const y = (i: number) =>
            75 + 44 * Math.pow(Math.min(1, Math.abs(132 - Math.abs(Math.abs(i * 9) - 132)) / 132), 2)
          b.beam(red, -116 + j * 9, y(j), -3820 + side * 10, -107 + j * 9, y(j + 1), -3820 + side * 10, 1.38)
        }
    b.flush()
    this.chunks.set(id, { shapes: b, near, actors })
  }
  draw(at: V, t: number, game: Game) {
    const { weather, fries } = game
    const center = Math.floor(-at.z / 100),
      b = this.live
    for (const [id, c] of this.chunks)
      if (Math.abs(id - center) > 11 || c.near !== Math.abs(id - center) <= 2) {
        c.shapes.dispose()
        this.chunks.delete(id)
      }
    b.clear()
    for (let id = center - 11; id <= center + 11; id++) {
      if (!this.chunks.has(id)) this.populate(id, Math.abs(id - center) <= 2)
      const cell = this.chunks.get(id)!
      for (const o of cell.actors) {
        if (o.k === 'rock' || o.k === 'stack') {
          if (Math.abs(o.x - at.x) < 230 && Math.abs(o.s + at.z) < 280 && o.y + o.h * 0.5 > 0)
            foam(b, o.x, -o.s, o.w, o.l, t)
        } else moving(b, o, t, weather, cell.near)
      }
    }
    for (let j = 0; j <= 1; j++) {
      const point = snack(j, t)
      if (point.distanceToSquared(at) < 400 ** 2) {
        person(b, point.x + 1.04, j ? 3.1 : 1.22, point.z, 0.68, t, point)
        carton(b, point, fries > j, j === 0)
      }
    }
    breeze(b, at, t, weather)
    tricks(b, at, t, game)
    if (Math.abs(-at.z - 3820) < 560)
      for (let j = -5; j <= 5; j++) {
        const x = -116 + j * 21,
          z = -3808
        weather.sample(pos.set(x, 59, z), t, wind)
        for (let i = 0; i < 5; i++) {
          const h = 0.44 * Math.sin(i + t * 6)
          b.add(
            'cube',
            i % 2 ? white : orange,
            x + i * wind.x * 0.64,
            59 - i * 0.66 + h + i * wind.y * 0.45,
            z + i * wind.z * 0.74,
            3.4,
            2.34,
            0.26,
            0,
            0.12 * h,
            0,
          )
        }
      }
    this.beam.visible = Math.abs(-at.z - lightS) < 900
    this.beam.rotation.y = t * 0.84
    b.flush()
  }
}
