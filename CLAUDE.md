# UI rules (school site)

Follow these on every screen you add or change. They come from the school's owner (2026-12-11) and go together with the general design rules in the ui-ux-pro-max / enjoydee-design skill.

1. **Create and edit open a page, never a pop-up.** Content forms (class, lesson, post, user, school, pricing plan, menu, template) get their own page. Pop-up forms are hard to use on phones and tablets. Small one-box actions stay as small dialogs: join with a code, change email, start attendance, add a person, new section, save as template.
2. **One set of fields with a LAO | English switch.** Never put "name (Lao)" and "name (English)" boxes side by side. Switching language saves a draft first: posts and lessons save to the server, because they have a draft status; everything else keeps a draft on the device (localStorage). Never store a PIN or password in a device draft. Publishing opens a review dialog that shows every language. An empty English field shows a warning but does not block publishing.
3. **Questions that need confirming use a Cancel / Proceed dialog.** Never use `window.confirm`.
4. **Every success and failure gets a dialog with OK.** No auto-hiding toasts. A failure shows the reason.

The shared kit is in `src/components/editor.tsx` (plus notify and confirmDialog in `src/components/ui.tsx`). It has useDraft, useLang, LangSwitch, EditorPage, ReviewDialog, BiField, EditLangCtx, notify and confirmDialog. Use it rather than building another one.
