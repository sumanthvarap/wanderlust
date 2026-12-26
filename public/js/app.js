/* Small progressive enhancements. The site works without this file. */
(function () {
  'use strict';

  // Press "/" anywhere to jump to the search box.
  document.addEventListener('keydown', function (event) {
    if (event.key !== '/' || event.metaKey || event.ctrlKey) return;
    var target = event.target;
    if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
    var input = document.querySelector('.hero-search input, .nav-search input');
    if (input) {
      event.preventDefault();
      input.focus();
    }
  });

  // Close the categories menu when clicking outside it.
  document.addEventListener('click', function (event) {
    var menu = document.querySelector('.cat-menu');
    if (menu && menu.open && !menu.contains(event.target)) menu.open = false;
  });

  // Give every search submit a visible working state, so a tap never looks dead.
  var searchForms = document.querySelectorAll('.hero-search, .nav-search');
  Array.prototype.forEach.call(searchForms, function (searchForm) {
    searchForm.addEventListener('submit', function () {
      var button = searchForm.querySelector('button[type="submit"]');
      if (!button) return;
      searchForm.classList.add('is-busy');
      searchForm.setAttribute('aria-busy', 'true');
      button.classList.add('is-busy');
      button.textContent = 'Searching...';
      // Disable on the next tick: some browsers drop the submit if the button
      // is disabled inside the submit handler.
      window.setTimeout(function () {
        button.disabled = true;
      }, 0);
    });
  });

  // If someone types a min price above the max price, swap them on submit.
  var form = document.querySelector('.filter-bar');
  if (form) {
    form.addEventListener('submit', function () {
      var min = form.querySelector('[name="minPrice"]');
      var max = form.querySelector('[name="maxPrice"]');
      if (!min || !max || !min.value || !max.value) return;
      if (Number(min.value) > Number(max.value)) {
        var swap = min.value;
        min.value = max.value;
        max.value = swap;
      }
    });
  }
})();
