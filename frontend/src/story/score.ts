import {TeaHouseAudio} from '../audio'

export const score = new TeaHouseAudio()

export function chime(kind:string) {
  if (kind === 'TEA') score.cue('REPORT')
  else if (kind === 'POUR') score.cue('PAGE')
  else score.cue(kind)
}
