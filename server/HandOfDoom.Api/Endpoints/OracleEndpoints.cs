using HandOfDoom.Api.Contracts;
using HandOfDoom.Api.Data;
using HandOfDoom.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HandOfDoom.Api.Endpoints;

public static class OracleEndpoints
{
    public static IEndpointRouteBuilder MapOracleEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/oracle/questions", async (
            AppDbContext db,
            string? category,
            int? limit,
            CancellationToken cancellationToken) =>
        {
            var take = Math.Clamp(limit ?? 20, 1, 50);
            var query = db.OracleQuestions.AsNoTracking().Where(question => question.Active);
            if (!string.IsNullOrWhiteSpace(category)) query = query.Where(question => question.Category == category);
            var items = await query.OrderBy(question => question.Id).Take(take).ToListAsync(cancellationToken);
            return Results.Ok(new OracleQuestionsResponse(
                items.Select(ToDto).ToList(),
                items.Count));
        });

        app.MapPost("/api/oracle/answers", async (
            OracleAnswerRequest? body,
            HttpContext context,
            AppDbContext db,
            CancellationToken cancellationToken) =>
        {
            var player = ApiResults.RequirePlayer(context);
            if (body is null) throw new ApiException(400, "Invalid request");
            if (body.QuestionId <= 0) throw new ApiException(400, "A valid oracle question is required");
            if (string.IsNullOrWhiteSpace(body.Answer)) throw new ApiException(400, "An answer is required");

            var question = await db.OracleQuestions
                .FirstOrDefaultAsync(question => question.Id == body.QuestionId, cancellationToken);
            if (question is null) throw new ApiException(404, "Oracle question not found");

            var answer = await db.PlayerOracleAnswers
                .FirstOrDefaultAsync(item => item.PlayerId == player.Id && item.QuestionId == body.QuestionId, cancellationToken);
            if (answer is null)
            {
                answer = new PlayerOracleAnswer
                {
                    PlayerId = player.Id,
                    QuestionId = body.QuestionId,
                    Answer = body.Answer
                };
                db.PlayerOracleAnswers.Add(answer);
            }
            else
            {
                answer.Answer = body.Answer;
                answer.AnsweredAt = DateTimeOffset.UtcNow;
            }

            await db.SaveChangesAsync(cancellationToken);
            return Results.Ok(new OracleAnswerResponse(question.Id, question.Text, question.Category, body.Answer, answer.AnsweredAt));
        });

        return app;
    }

    private static OracleQuestionDto ToDto(OracleQuestion question) => new(question.Id, question.Text, question.Category, question.Active);
}
