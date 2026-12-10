package waypoint.harvest;

import java.util.List;
import waypoint.harvest.Hike.Point;

record GrandTetonRoutes(String id, String name, String trailhead, double miles, String sourceUrl,
                        Point start, List<String> approach, List<String> loop) {
    // NPS GEOMETRYIDs in walking order. OBJECTIDs can change when the layer is republished.
    static final List<GrandTetonRoutes> ROUTES = List.of(
            new GrandTetonRoutes("jenny-lake-loop", "Jenny Lake Loop", "Jenny Lake Trailhead", 7.1,
                    "https://www.nps.gov/thingstodo/jennylakeloop.htm",
                    new Point(43.75365996, -110.72367061), List.of(), List.of(
                            "3e2342c5-49ed-4a74-bf8b-e168cfec0dc1",
                            "a7964a67-a092-49a6-958e-bac8746ce9ee",
                            "a52cc84c-f677-4701-b3b4-acf7c96cc3ed",
                            "40494cf7-09e1-4d90-9dc1-949f3cbd90bd",
                            "a005ad1f-0fa7-4674-abed-f5cb10f80f5b",
                            "25ad69b6-9dbb-4b99-be9a-88dfd638b92f",
                            "5f218e02-b868-48d2-9dad-767db754d012",
                            "f00b9a01-1a24-4df0-a3d4-ba779829ff8d",
                            "1cdb5ee1-451b-4a05-9df2-69a6c86116c0",
                            "84b9f7bc-a394-4181-9361-fa9f98d2038d",
                            "bece55ce-f716-4e89-a154-d77e3e5806f6",
                            "d18612ff-25ad-4bb4-9d1e-1f1941d2e9cb",
                            "b751abab-a8b0-4a49-ae70-12d5b1b209bf",
                            "38153a65-0d79-4e61-83e7-6e5afabe0126",
                            "541d4034-7914-4ccc-b673-8d4e915a38eb",
                            // South Jenny Lake Walkways close the loop near the trailhead.
                            "2f730235-54d8-48d0-8c5c-5a1f4c5c13dc",
                            "93a9d864-0456-48f1-82ab-8cc01fe33220",
                            "25dab60d-0783-4c2e-8810-ce5d919b06c0")),
            new GrandTetonRoutes("taggart-lake-beaver-creek-loop", "Taggart Lake – Beaver Creek Loop",
                    "Taggart Lake Trailhead", 3.8, "https://www.nps.gov/thingstodo/taggartloop.htm",
                    new Point(43.69317928, -110.73300495),
                    List.of("3659a61c-74e8-4988-a8c7-5ff147365f95",
                            "34ade2f7-35ed-4bf4-a772-41d43bb7ddb7"),
                    List.of("5aaf7ea3-ba2b-4e8a-8f7e-2bc71e37583b",
                            "bf4b3a2a-7e6d-45e1-8582-ce6bc902acbf",
                            "d5a64f10-cb19-4941-91d0-7cb8373c2ee6",
                            "55e55a53-9a52-494d-92fc-343095fcaee6",
                            // Valley Trail connects Taggart Lake to the Beaver Creek return.
                            "411da8ab-e51c-4deb-9a14-610dcdf9b2bd",
                            "0222f4c1-8ade-4967-823e-8c4019798417",
                            "3c8f1182-b791-4109-a990-ef921bae62fe",
                            "60c3c612-2a1b-424b-a54e-17c836d507bf")));
}
