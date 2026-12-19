// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { ScoreLegend } from '@/components/score-legend'
import { bands, rankBand, scoreBand, structureColors } from './score-scale'
import { dominantDomain, participantDetails } from './participant'

it.each([true, false])('matches the visible legend to each SVG band (ranked: %s)', ranked => {
  const legend = render(<ScoreLegend ranked={ranked} structure />)
  const items = legend.getAllByRole('listitem')
  const scores = [81, 80, 60, 40, 20]
  const rows = scores.map((score, index) => ({ no: index + 1, score }))
  const colors = structureColors({ ranked_categories: rows.reverse() }, ranked)
  const ranges = ranked
    ? ['0–15%', '>15–35%', '>35–55%', '>55–75%', '>75–100%']
    : ['>80–100%', '>60–80%', '>40–60%', '>20–40%', '0–20%']
  items.forEach((item, i) => {
    expect(item.textContent).toBe(bands[i].label + ranges[i])
    const color = colors.get(`tb40.result.[6].[${i}].${ranked ? 'rankColor' : 'color'}`)
    expect(item.querySelector<HTMLElement>('.score-color')?.style.backgroundColor).toBe(color)
  })
  expect(colors.size).toBe(5)
  legend.unmount()
})

it('uses strict score thresholds and inclusive rank limits', () => {
  expect([100, 81, 80, 61, 60, 41, 40, 21, 20, 0].map(s => scoreBand(s).label))
    .toEqual(bands.flatMap(b => [b.label, b.label]))
  expect([0, 15, 16, 35, 36, 55, 56, 75, 76, 100].map(i => rankBand(i, 101).label))
    .toEqual(bands.flatMap(b => [b.label, b.label]))
  expect(structureColors({}, true).size).toBe(0)
})

it('identifies both energy groups and avoids guessing when results are missing', () => {
  expect([1, 2, 3, 4, 5, 6].map(no => dominantDomain({ no: String(no) })))
    .toEqual(['Karsa', 'Cipta', 'Rasa', 'Karsa', 'Cipta', 'Rasa'])
  expect(dominantDomain()).toBeNull()
})

it('uses recorded age or age on the test date, leaving missing ages blank', () => {
  const profile = { created: '2026-06-15T06:00:00Z', birth_date: '2016-06-16' }
  expect(participantDetails({ ...profile, age: 12 }).age).toBe(12)
  expect(participantDetails(profile).age).toBe(9)
  expect(participantDetails({ ...profile, birth_date: '2016-06-15' }).age).toBe(10)
  expect(participantDetails({ age: 0 }).age).toBeUndefined()
})
