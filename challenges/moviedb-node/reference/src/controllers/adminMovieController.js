const { HttpError } = require("../router");

function adminMovieController(db, movies, notifier) {
  const parse = (body) => {
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "JSON object body required");
    const title = typeof body.title === "string" ? body.title.replace(/\s+/g, " ").trim() : "";
    if (!title || title.length > 200) throw new HttpError(400, "title is required (1..200 chars)");
    if (!Array.isArray(body.starIds) || body.starIds.length === 0 || body.starIds.length > 50) throw new HttpError(400, "starIds must be a non-empty array");
    const starIds = [...new Set(body.starIds)];
    for (const s of starIds) if (typeof s !== "string" || !db.stars.some((x) => x.id === s)) throw new HttpError(400, `unknown star ${JSON.stringify(s)}`);
    return { title, starIds };
  };

  return {
    addMovie({ body }) {
      const movie = movies.save(parse(body));
      notifier.notifyFollowers(movie, "announced");
      return { status: 201, body: movie };
    },
    launchMovie({ params }) {
      const movie = movies.findById(params.id);
      if (!movie) throw new HttpError(404, "movie not found");
      if (movie.status === "launched") throw new HttpError(409, "movie already launched");
      const saved = movies.update({ ...movie, status: "launched" });
      notifier.notifyFollowers(saved, "launched");
      return { body: saved };
    },
  };
}
module.exports = { adminMovieController };
