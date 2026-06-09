from app.parser.circuit_parser import parse_circuit_number


def main():
    examples = [
        "CL2IDFS-(2,4,6)N,(8,10,12)N,(14,16,18)N",
        "CL2IDFS-20N,22N,24N,26N",
        "07N-LNP-01\n1N,3N,5N,7N,9N,11N,13N,15N,23N",
        "(43,45),22N,26N,52N,54N",
        "NONE",
    ]

    for raw in examples:
        result = parse_circuit_number(raw, fallback_source="07N-LNP-01")
        print("\nRAW:")
        print(raw)
        print("SOURCE:", result["source"])
        print("CIRCUIT GROUPS:", result["circuit_groups"])


if __name__ == "__main__":
    main()

