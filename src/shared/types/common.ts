export type VisitorId =
  | 'hedgehog'
  | 'fox'
  | 'rabbit'
  | 'bear'
  | 'capybara'
  | 'calico_cat'
  | 'shiba'
  | 'tarsier';

export type DrinkBaseId =
  | 'chamomile'
  | 'matcha'
  | 'hibiscus'
  | 'ginger'
  | 'lavender'
  | 'espresso'
  | 'hojicha'
  | 'cocoa'
  | 'peppermint'
  | 'turmeric';

export interface PlayerProfile {
  name: string;
}

export type LightingMode = 'daylight' | 'night';

export type DayCycleMode = 'auto' | 'realtime';

export type DayCyclePhase =
  | 'dawn'
  | 'morning'
  | 'afternoon'
  | 'sunset'
  | 'twilight'
  | 'night';

export type CameraFocusMode = 'roam' | 'brew' | 'build' | 'breathe' | 'tower';
