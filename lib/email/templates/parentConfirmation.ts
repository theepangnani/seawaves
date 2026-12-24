import { renderEmail } from './render';

type Props = {
  programTitle: string;
  season?: string;
  schedule?: string;
  location?: string;
  price?: string;
  status: 'enrolled' | 'waitlist';
  ageFlag: boolean;
};

/**
 * Holds nothing the sender typed: anyone can enter anyone's address in the form, so the site must not
 * carry their words, or a child's name, to it.
 */
export const parentConfirmation = ({ programTitle, status, ageFlag, ...program }: Props) => renderEmail({
  subject: status === 'waitlist' ? `You're on the waitlist: ${programTitle}` : `Enrollment received: ${programTitle}`,
  intro: status === 'waitlist'
    ? 'The program is full, so your child is on the waitlist. We will contact you if a place opens.'
    : ageFlag
      ? "We have your enrollment. Your child's birth year is outside this program's range, so we will check it and contact you."
      : 'Your child is enrolled. We will contact you about next steps.',
  rows: [
    ['Program', programTitle],
    ['Season', program.season],
    ['Schedule', program.schedule],
    ['Location', program.location],
    ['Price', program.price],
    ['Status', status === 'waitlist' ? 'Waitlist' : ageFlag ? 'Enrolled, age to be checked' : 'Enrolled'],
  ],
  closing: 'Questions, or something to change? Reply to this email.',
});
