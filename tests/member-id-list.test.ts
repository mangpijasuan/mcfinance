import { expect, it } from 'vitest'
import { parseMemberIds } from '@/lib/memberIdList'

it('reads a pasted list of Member IDs: any separator, upper case, no repeats, in order', () => {
  expect(parseMemberIds('mc-10002\nMC-10001, mc-10002;  MC-10003\t')).toEqual(['MC-10002', 'MC-10001', 'MC-10003'])
  expect(parseMemberIds('')).toEqual([])
  expect(parseMemberIds(' \n , ; ')).toEqual([])
})
