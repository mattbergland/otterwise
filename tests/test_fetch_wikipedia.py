import unittest
from unittest.mock import patch

from scripts.fetch_wikipedia import category_sizes, certify_clues, select_clues


class ClueQualityTests(unittest.TestCase):
    def test_sizes_use_article_page_counts_and_skip_hidden_categories(self):
        with patch("scripts.fetch_wikipedia.query", return_value={"query": {"pages": [
            {"title": "Category:Useful", "categoryinfo": {"size": 501, "pages": 67}},
            {"title": "Category:Hidden", "categoryinfo": {"size": 2, "pages": 2, "hidden": True}},
            {"title": "Category:Missing", "missing": True},
        ]}}) as query:
            self.assertEqual(category_sizes(["Useful", "Hidden", "Missing"]), {"Useful": 67})
            query.assert_called_once_with(titles="Category:Useful|Category:Hidden|Category:Missing", prop="categoryinfo")

    def test_clue_selection_drops_broad_categories_and_requires_specificity(self):
        sizes = {"Broad": 501, "Specific A": 10, "Specific B": 25, "Specific C": 90, "Context": 200}
        clues, score = select_clues(sizes, sizes)
        self.assertEqual(clues, ["Specific A", "Specific B", "Specific C", "Context"])
        self.assertGreater(score, 0.82)
        self.assertIsNone(select_clues(["Broad", "Specific A", "Specific B", "Specific C"], sizes))
        self.assertIsNone(select_clues(sizes, dict(sizes, **{"Specific C": 180})))
        self.assertIsNone(select_clues(sizes, dict.fromkeys(sizes, 150)))

    def test_intersection_includes_non_catalog_articles_across_continuation(self):
        def page(page_id, *names):
            return {"pageid": page_id, "categories": [{"title": f"Category:{name}"} for name in names]}

        candidates = [
            {"id": 1, "categories": ["Anchor", "A", "B", "C"]},
            {"id": 2, "categories": ["Anchor", "A", "C", "D"]},
        ]
        continuation = {"continue": "||", "gcmcontinue": "next-page"}
        with patch("scripts.fetch_wikipedia.query", side_effect=[
            {"query": {"pages": [page(1, "A", "B", "C"), page(2, "A", "C")]}, "continue": continuation},
            {"query": {"pages": [page(2, "D"), page(99, "A", "B", "C")]}},
        ]) as query:
            self.assertEqual(certify_clues(candidates), {1: [1, 99], 2: [2]})
            self.assertEqual(query.call_args.kwargs["gcmcontinue"], "next-page")
            self.assertEqual(query.call_args.kwargs["gcmtitle"], "Category:Anchor")
            self.assertEqual(query.call_args.kwargs["gcmnamespace"], 0)
