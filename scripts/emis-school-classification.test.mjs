import test from 'node:test'
import assert from 'node:assert/strict'
import { inferPrivateSchoolLevel, parseEmisSectionHeading } from '../src/lib/emisSchoolClassification.js'

test('recognises public regional primary and high school sections', () => {
  assert.deepEqual(parseEmisSectionHeading('HHOHHO PRIMARY SCHOOLS'), {
    region: 'Hhohho', ownership: 'non_private', educationLevel: 'primary_school'
  })
  assert.deepEqual(parseEmisSectionHeading('LUBOMBO HIGH SCHOOLS'), {
    region: 'Lubombo', ownership: 'non_private', educationLevel: 'secondary_school'
  })
})

test('recognises private regional headings without carrying the previous level', () => {
  assert.deepEqual(parseEmisSectionHeading('HHOHHO REGION PRIVATE SCHOOLS'), {
    region: 'Hhohho', ownership: 'private', educationLevel: null
  })
  assert.deepEqual(parseEmisSectionHeading('SHISELWENI REGION PRIVATE SCHOOL'), {
    region: 'Shiselweni', ownership: 'private', educationLevel: null
  })
  assert.deepEqual(parseEmisSectionHeading('MANZINI REGION PRIVATE SCHOOLS'), {
    region: 'Manzini', ownership: 'private', educationLevel: null
  })
})

test('infers private school level only from explicit level text', () => {
  assert.equal(inferPrivateSchoolLevel('Grace Primary School'), 'primary_school')
  assert.equal(inferPrivateSchoolLevel('Educare Child Care & Learning Centre Pr.'), 'primary_school')
  assert.equal(inferPrivateSchoolLevel('Harold\'s Academy HIGH'), 'secondary_school')
  assert.equal(inferPrivateSchoolLevel('Ka-Zakhali High School'), 'secondary_school')
  assert.equal(inferPrivateSchoolLevel('Metropolitan College'), null)
  assert.equal(inferPrivateSchoolLevel('Stan Academy'), null)
  assert.equal(inferPrivateSchoolLevel('Tokumbo Private School'), null)
})
