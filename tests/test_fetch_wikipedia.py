import io
import json
import unittest
from unittest.mock import patch

from scripts.fetch_wikipedia import MalformedGuesses, blind_guesses, category_memberships, category_sizes, certify_clues, closest_matches, eligible_expansion, guessability, page_batch, read_titles, reveals_answer, safe_categories, select_clues
from scripts.harvest_wikipedia import discover


SOFTBANK = {
    "Mobile phone companies of Japan": 9,
    "Telecommunications companies of Japan": 11,
    "Japanese companies established in 1981": 14,
    "Internet service providers of Japan": 16,
    "Telecommunications companies established in 1981": 19,
    "Telecommunications companies based in Tokyo": 21,
    "Keiretsu": 22,
    "Conglomerate companies of Japan": 38,
    "Holding companies based in Tokyo": 49,
    "1994 initial public offerings": 74,
    "Vodafone": 90,
    "Companies in the Nikkei 225": 210,
    "Japanese brands": 759,
}


def softbank_selection():
    return select_clues(SOFTBANK, SOFTBANK, "Japanese investment holding company", "", "SoftBank Group")


class ClueQualityTests(unittest.TestCase):
    def test_expansion_rejects_clues_that_are_exact_answer_aliases(self):
        self.assertTrue(reveals_answer(["Webcomics"], "Webcomic", ["Web comics", "Webcomics"]))
        self.assertFalse(reveals_answer(["Software testing"], "Penetration test", ["Security testing"]))

    def test_expansion_title_file_can_contain_a_literal_topic_marker(self):
        with patch("pathlib.Path.read_text", return_value="@Culture\n=2\n\\@midnight\nAfter Midnight"):
            self.assertEqual(read_titles(), {
                "@midnight": ("Culture", 2, []), "After Midnight": ("Culture", 2, []),
            })

    def test_expansion_excludes_hidden_clues_stubs_lists_and_off_topic_pages(self):
        with patch("scripts.fetch_wikipedia.query", return_value={"query": {"pages": [{
            "pageid": 12, "title": "Example", "categories": [
                {"title": "Category:Programming languages", "hidden": False},
                {"title": "Category:Programming language stubs", "hidden": True},
            ],
        }]}}):
            page = page_batch(["Example"], expanded=True)["Example"]
        self.assertEqual(page["categories"], ["Programming languages"])
        self.assertFalse(eligible_expansion(page))
        self.assertTrue(eligible_expansion({**page, "stub": False}))
        self.assertFalse(eligible_expansion({**page, "stub": False, "title": "List of examples"}))
        self.assertFalse(eligible_expansion({**page, "stub": False, "categories": ["Cereal brands"]}))
        self.assertFalse(eligible_expansion({**page, "stub": False, "categories": ["Computer-animated films"]}))
        self.assertFalse(eligible_expansion({**page, "stub": False, "description": "Catalan protest group",
                                            "categories": ["Internet vigilantism"]}))

    def test_harvest_follows_subcategories_but_skips_lists_and_stubs(self):
        graph = {"Operating systems": [
            {"ns": 0, "title": "List of operating systems"},
            {"ns": 14, "title": "Category:Software stubs"},
            {"ns": 14, "title": "Category:Operating system families"},
        ], "Operating system families": [
            {"ns": 0, "title": "Unix"},
            {"ns": 14, "title": "Category:Operating systems"},
        ]}
        with patch("scripts.harvest_wikipedia.ROOTS", {"Systems": ("Operating systems",)}), \
                patch("scripts.harvest_wikipedia.members", side_effect=graph.__getitem__):
            self.assertEqual(discover("Systems", 10, 10, 2), ("Systems", {"Unix": 2}))

    def test_sizes_use_article_page_counts_and_skip_hidden_categories(self):
        with patch("scripts.fetch_wikipedia.query", return_value={"query": {"pages": [
            {"title": "Category:Useful", "categoryinfo": {"size": 501, "pages": 67}},
            {"title": "Category:Hidden", "categoryinfo": {"size": 2, "pages": 2, "hidden": True}},
            {"title": "Category:Missing", "missing": True},
        ]}}) as query:
            self.assertEqual(category_sizes(["Useful", "Hidden", "Missing"]), {"Useful": 67})
            query.assert_called_once_with(titles="Category:Useful|Category:Hidden|Category:Missing", prop="categoryinfo")

    def test_clue_selection_drops_broad_categories_and_requires_specificity(self):
        clues, reserves, signals, _ = softbank_selection()
        self.assertIn("Holding companies based in Tokyo", clues)
        self.assertGreaterEqual(len(clues), 5)
        self.assertLessEqual(sum("telecom" in signals[clue][1] for clue in clues), 2)
        self.assertFalse({"1994 initial public offerings", "Companies in the Nikkei 225", "Japanese brands"} & set(clues + reserves))
        self.assertIsNone(select_clues(SOFTBANK, dict.fromkeys(SOFTBANK, 150), "investment holding company", "", "SoftBank"))

    def test_year_and_type_alone_are_not_a_defining_identity(self):
        clues = ["1960s software", "Computer-related introductions in 1964", "32-bit computers", "Computing platforms", "1964 introductions"]
        self.assertIsNone(select_clues(clues, dict.fromkeys(clues, 12), "IBM computer family (1964–1977)", "", "IBM System/360"))

    def test_answer_phrases_with_short_parts_and_editorial_exclusions_are_not_shown(self):
        self.assertEqual(safe_categories(["Wi-Fi", "Wi-Fi Alliance", "Wireless networking", "Computing platforms"],
                                        "Wi-Fi", "Wi-Fi", ["WiFi"], ["Computing platforms"]), ["Wireless networking"])

    def test_intersection_includes_non_catalog_articles_across_continuation(self):
        def page(page_id, *names):
            return {"pageid": page_id, "categories": [{"title": f"Category:{name}"} for name in names]}

        continuation = {"continue": "||", "gcmcontinue": "next-page"}
        with patch("scripts.fetch_wikipedia.query", side_effect=[
            {"query": {"pages": [page(1, "A", "B", "C"), page(2, "A", "C")]}, "continue": continuation},
            {"query": {"pages": [page(2, "D"), page(99, "A", "B", "C")]}},
        ]) as query:
            members = category_memberships("Anchor", ["A", "B", "C", "D"])
            self.assertEqual(closest_matches(["Anchor", "A", "B", "C"], members), ([1, 99], [(2, "B")]))
            self.assertEqual(closest_matches(["Anchor", "A", "C", "D"], members), ([2], [(1, "D"), (99, "D")]))
            self.assertEqual(query.call_args.kwargs["gcmcontinue"], "next-page")
            self.assertEqual(query.call_args.kwargs["gcmtitle"], "Category:Anchor")
            self.assertEqual(query.call_args.kwargs["gcmnamespace"], 0)

    def test_a_popular_near_match_missing_the_first_anchor_requires_another_clue(self):
        selected, reserves, options, identity = softbank_selection()
        self.assertTrue(reserves)
        members = {1: set(selected + reserves), 80: set(selected[1:]), 90: set(selected[1:])}
        views = {1: 80, 80: 75, 90: 10}
        selection = (selected, reserves, options, identity)
        revised, audit = certify_clues(1, selection, SOFTBANK, members, views)
        self.assertEqual(len(revised), len(selected) + 1)
        self.assertEqual(audit["intersection"], [1])
        self.assertEqual(audit["nearMisses"]["remaining"], [])
        self.assertEqual([(candidate["id"], candidate["competitive"]) for candidate in audit["nearMisses"]["alternatives"]],
                         [(80, True), (90, False)])
        self.assertIsNone(certify_clues(1, (selected, [], options, identity), SOFTBANK, members, views))

    def test_blind_guessability_retries_with_public_clues_only_and_accepts_aliases(self):
        selection = softbank_selection()
        selected, reserves, _, _ = selection
        members = {1: set(selected + reserves)}
        article = {"id": 1, "title": "SoftBank Group", "aliases": ["SoftBank Corp."]}
        first = certify_clues(1, selection, SOFTBANK, members, {})
        blind = unittest.mock.Mock(side_effect=[
            ["One", "Two", "Three", "SoftBank Group", "Five"],
            ["One", "SoftBank Corp.", "Three", "Four", "Five"],
        ])
        revised, audit = guessability(article, first, selection, SOFTBANK, members, {}, blind)
        self.assertEqual(audit["guessability"]["rank"], 2)
        self.assertEqual(audit["guessability"]["originalRank"], 4)
        self.assertEqual([call.args for call in blind.call_args_list], [(selected,), (revised,)])

    @staticmethod
    def guess_response(guesses):
        return io.StringIO(json.dumps({"output": [{"type": "message", "content": [
            {"type": "output_text", "text": json.dumps({"guesses": guesses})},
        ]}]}))

    @patch("scripts.fetch_wikipedia.time.sleep")
    @patch("scripts.fetch_wikipedia.urllib.request.urlopen")
    @patch.dict("os.environ", {"OPENAI_API_KEY": "test"})
    def test_blind_request_enforces_five_titles_and_retries_bad_responses(self, urlopen, sleep):
        guesses = ["One", "Two", "Three", "Four", "Five"]
        urlopen.side_effect = [self.guess_response(guesses[:4]), self.guess_response(guesses)]
        self.assertEqual(blind_guesses(["Clue"]), guesses)
        request = json.loads(urlopen.call_args.args[0].data)
        response_format = request["text"]["format"]
        self.assertEqual(response_format["type"], "json_schema")
        self.assertTrue(response_format["strict"])
        self.assertEqual(response_format["schema"]["properties"]["guesses"], {
            "type": "array", "items": {"type": "string"}, "minItems": 5, "maxItems": 5,
        })
        sleep.assert_called_once_with(1)

    @patch("scripts.fetch_wikipedia.time.sleep")
    @patch("scripts.fetch_wikipedia.urllib.request.urlopen")
    @patch.dict("os.environ", {"OPENAI_API_KEY": "test"})
    def test_exhausted_malformed_responses_reject_only_the_affected_question(self, urlopen, sleep):
        selection = softbank_selection()
        selected, reserves, _, _ = selection
        members = {1: set(selected + reserves)}
        article = {"id": 1, "title": "SoftBank Group", "aliases": []}
        first = certify_clues(1, selection, SOFTBANK, members, {})
        guesses = ["SoftBank Group", "Two", "Three", "Four", "Five"]
        urlopen.side_effect = [io.StringIO("{}"), self.guess_response(guesses + ["Six"]),
                               self.guess_response([*guesses[:4], " "]), self.guess_response(guesses)]
        with patch("builtins.print") as log:
            self.assertIsNone(guessability(article, first, selection, SOFTBANK, members, {}, blind_guesses))
        self.assertIn("rejected SoftBank Group (1)", log.call_args.args[0])
        self.assertEqual(urlopen.call_count, 3)
        self.assertEqual(sleep.call_count, 2)
        _, audit = guessability(article, first, selection, SOFTBANK, members, {}, blind_guesses)
        self.assertEqual(audit["guessability"]["rank"], 1)

    def test_malformed_reserve_clues_reject_the_question(self):
        selection = softbank_selection()
        selected, reserves, _, _ = selection
        members = {1: set(selected + reserves)}
        article = {"id": 1, "title": "SoftBank Group", "aliases": []}
        first = certify_clues(1, selection, SOFTBANK, members, {})
        blind = unittest.mock.Mock(side_effect=[
            ["One", "Two", "Three", "Four", "Five"], MalformedGuesses("Bad response"),
        ])
        with patch("builtins.print") as log:
            self.assertIsNone(guessability(article, first, selection, SOFTBANK, members, {}, blind))
        self.assertEqual(blind.call_count, 2)
        self.assertIn("rejected SoftBank Group (1)", log.call_args.args[0])
