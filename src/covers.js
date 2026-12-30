import covers from './data/covers.json'

// The pass circuit shares group 0 with the open route. Its photograph
// follows the numbered groups, without changing any network or save ID.
export function stageCover(stage){
  return stage.course.circuit?covers[covers.length-1]:covers[stage.group]
}
