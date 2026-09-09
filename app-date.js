(function () {
  function localDate(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  window.today = localDate;

  const utcToday = new Date().toISOString().slice(0, 10);
  const localToday = localDate();
  ["readingDate", "eventDate"].forEach((id) => {
    const input = document.getElementById(id);
    if (input && (!input.value || input.value === utcToday)) input.value = localToday;
  });
}());
