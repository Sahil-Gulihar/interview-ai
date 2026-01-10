import { Resend } from "resend";
import { env } from "../env.js";

const resend = new Resend(env.RESEND_API_KEY);

export async function sendEvaluationReadyEmail(
  to: string,
  interviewId: string
) {
  const evaluationUrl = `${env.FRONTEND_URL}/evaluation/${interviewId}`;

  const { error } = await resend.emails.send({
    from: "Interview AI <noreply@sahilgulihar.com>",
    to,
    subject: "Your Interview Evaluation is Ready",
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #333;">Your Interview Evaluation is Ready</h1>
        <p style="color: #666; font-size: 16px;">
          Great news! We've finished evaluating your interview.
          Click the button below to view your detailed feedback and scores.
        </p>
        <a href="${evaluationUrl}"
           style="display: inline-block; padding: 12px 24px; background-color: #0070f3;
                  color: white; text-decoration: none; border-radius: 6px; margin: 20px 0;">
          View Evaluation
        </a>
        <p style="color: #999; font-size: 14px;">
          Or copy this link: ${evaluationUrl}
        </p>
      </div>
    `,
  });

  if (error) {
    console.error("Failed to send evaluation email:", error);
    throw error;
  }
}
