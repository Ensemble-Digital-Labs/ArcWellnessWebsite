import { post } from "./documents/post";
import { redirect } from "./documents/redirect";
import { articleSection } from "./objects/articleSection";
import { faqItem } from "./objects/faqItem";
import { schemaAboutItem } from "./objects/schemaAboutItem";
import {
  bulletList,
  cardItem,
  cardList,
  compareList,
  compareRow,
} from "./objects/sectionList";

export const schemaTypes = [
  post,
  redirect,
  articleSection,
  faqItem,
  schemaAboutItem,
  cardItem,
  compareRow,
  bulletList,
  cardList,
  compareList,
];
