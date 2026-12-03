import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";

/**
 * Loads a book and verifies the calling user owns it. Throws on missing
 * identity, missing book, or ownership mismatch. Use at the top of every
 * public action that accepts a bookId before doing expensive work.
 */
export async function requireBookOwner(
  ctx: any,
  bookId: Id<"books">,
): Promise<any> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("Not signed in");
  const book = await ctx.runQuery(internal.books.getInternal, { id: bookId });
  if (!book || book.userId !== identity.subject) {
    throw new Error("Forbidden");
  }
  return book;
}

export async function requirePageOwner(
  ctx: any,
  pageId: Id<"pages">,
): Promise<{ page: any; book: any }> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("Not signed in");
  const page = await ctx.runQuery(internal.pages.getInternal, { id: pageId });
  if (!page) throw new Error("Page not found");
  const book = await ctx.runQuery(internal.books.getInternal, {
    id: page.bookId,
  });
  if (!book || book.userId !== identity.subject) {
    throw new Error("Forbidden");
  }
  return { page, book };
}

export async function requireCharacterOwner(
  ctx: any,
  characterId: Id<"characters">,
): Promise<{ character: any; book: any }> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("Not signed in");
  const character = await ctx.runQuery(internal.characters.getInternal, {
    id: characterId,
  });
  if (!character) throw new Error("Character not found");
  const book = await ctx.runQuery(internal.books.getInternal, {
    id: character.bookId,
  });
  if (!book || book.userId !== identity.subject) {
    throw new Error("Forbidden");
  }
  return { character, book };
}
