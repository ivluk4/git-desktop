export interface IDiffSearchState {
  readonly isSearching: boolean
  readonly query: string
}

let currentState: IDiffSearchState = {
  isSearching: false,
  query: '',
}

export function getDiffSearchState(): IDiffSearchState {
  return currentState
}

export function setDiffSearchState(next: Partial<IDiffSearchState>) {
  currentState = {
    isSearching: next.isSearching ?? currentState.isSearching,
    query: next.query ?? currentState.query,
  }
}
