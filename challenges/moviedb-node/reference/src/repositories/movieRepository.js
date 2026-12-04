function movieRepository(db, now) {
  return {
    save(fields) {
      const movie = { id: db.seq.movie++, status: "announced", createdAt: now().toISOString(), ...fields };
      db.movies.push(movie);
      return movie;
    },
    findById(id) { return db.movies.find((m) => String(m.id) === String(id)) ?? null; },
    update(movie) { const i = db.movies.findIndex((m) => m.id === movie.id); db.movies[i] = movie; return movie; },
  };
}
module.exports = { movieRepository };
