/* ============================================================
   PROJECT + WAVEFORM DATA
   wave string grammar (custom, wavedrom-inspired):
     '0' '1'  -> logic level (bit lane)
     'x'      -> unknown/don't-care
     '.'      -> hold previous value
     '2'-'9'  -> bus takes next value from `data[]` (bus lane)
     'p'      -> clock cycle (rising then falling edge)
   ============================================================ */

const PROJECTS = [
  {
    id: "alu",
    file: "alu.v",
    phase: "verilog",
    phaseLabel: "Verilog",
    tier: "Beginner",
    title: "4-bit ALU",
    blurb: "Combinational ALU — ADD / SUB / AND / OR / XOR with carry & zero flags.",
    built: "A 4-bit ALU supporting five operations with a carry-out flag and a zero flag, fully combinational, single module, self-checking testbench.",
    decision: "Used a W+1 bit intermediate wire to capture carry-out without truncating the result first — avoids the classic silent-carry bug in chained arithmetic.",
    concepts: ["Parameterized module width", "always @(*) + case", "wire vs reg", "Self-checking testbench"],
    code: `module alu #(parameter W = 4) (
    input  [W-1:0] a, b,
    input  [2:0]   op,
    output reg [W-1:0] result,
    output             carry, zero
);
    reg [W:0] full;

    always @(*) begin
        full = 0;
        case (op)
            3'b000: full = a + b;
            3'b001: full = a - b;
            3'b010: full = a & b;
            3'b011: full = a | b;
            3'b100: full = a ^ b;
            default: full = 0;
        endcase
    end

    assign result = full[W-1:0];
    assign carry  = full[W];
    assign zero   = (result == 0);
endmodule`,
    signals: [
      { name: "op",     type: "bus", wave: "x22222x", data: ["ADD","SUB","AND","OR","XOR"] },
      { name: "a",      type: "bus", wave: "x22222x", data: ["9","9","9","9","9"] },
      { name: "b",      type: "bus", wave: "x22222x", data: ["5","5","5","5","5"] },
      { name: "result", type: "bus", wave: "x22222x", data: ["14","4","1","13","12"] },
      { name: "carry",  type: "bit", wave: "x000000" },
      { name: "zero",   type: "bit", wave: "x000000" }
    ]
  },
  {
    id: "traffic",
    file: "traffic_light_fsm.v",
    phase: "verilog",
    phaseLabel: "Verilog",
    tier: "Medium",
    title: "Traffic Light FSM",
    blurb: "Three-state Moore FSM with configurable timeouts and a pedestrian override.",
    built: "A traffic light controller — RED / GREEN / YELLOW, each held for a configurable cycle count, with a pedestrian input that forces immediate transition back to RED from any state.",
    decision: "Set a single `timeout` value inside the combinational block instead of hardcoding counters per branch — adding a state only needs one case line, and the override needed zero restructuring.",
    concepts: ["Two-block FSM style", "Sequential counter", "Moore output encoding", "Clocked testbench stimulus"],
    code: `localparam RED=2'd0, GREEN=2'd1, YELLOW=2'd2;
localparam RED_T=10, GREEN_T=8, YELLOW_T=3;

// Block 1 -- state register + cycle counter
always @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
        state <= RED; counter <= 0;
    end else if (pedestrian) begin
        state <= RED; counter <= 0;      // override
    end else if (counter == timeout-1) begin
        state <= next_state; counter <= 0;
    end else
        counter <= counter + 1;
end

// Block 2 -- next-state + timeout (combinational)
always @(*) begin
    case (state)
        RED:    begin next_state=GREEN;  timeout=RED_T;    end
        GREEN:  begin next_state=YELLOW; timeout=GREEN_T;  end
        YELLOW: begin next_state=RED;    timeout=YELLOW_T; end
        default:begin next_state=RED;    timeout=RED_T;    end
    endcase
end`,
    signals: [
      { name: "clk",        type: "clk",  wave: "pppppppppppppppppppp" },
      { name: "state",      type: "bus",  wave: "2.........3..4......", data: ["RED","GREEN","YELLOW"] },
      { name: "pedestrian", type: "bit",  wave: "0..............1...0" }
    ]
  },
  {
    id: "uart",
    file: "uart_tx.v",
    phase: "verilog",
    phaseLabel: "Verilog",
    tier: "Hard",
    title: "UART Transmitter",
    blurb: "8N1 UART TX with baud-rate generator, shift register, and self-checking loopback.",
    built: "A UART transmitter implementing 8N1 framing — 1 start, 8 data, 1 stop bit — with a configurable baud-rate generator and a self-checking testbench that reconstructs and compares the sent byte.",
    decision: "Gated every state transition behind a single `baud_tick` pulse instead of counting raw clock cycles inside the FSM — cleanly separates timing from logic, the same pattern used in SPI and I2C.",
    concepts: ["Timing-sensitive FSM", "Baud-tick pipeline", "Non-blocking sequential logic", "$error self-checking"],
    code: `// Baud rate generator
always @(posedge clk or negedge rst_n) begin
    if (!rst_n) baud_cnt <= 0;
    else if (baud_cnt == BAUD_DIV-1) baud_cnt <= 0;
    else baud_cnt <= baud_cnt + 1;
end
assign baud_tick = (baud_cnt == BAUD_DIV-1);

// Transmit FSM -- gated entirely behind baud_tick
always @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin state <= IDLE; tx <= 1'b1; end
    else if (baud_tick) begin
        case (state)
            IDLE: if (send) begin
                shift_reg <= data_in; tx <= 1'b0;
                bit_cnt <= 0; state <= DATA;
            end
            DATA: begin
                tx <= shift_reg[0];
                shift_reg <= shift_reg >> 1;
                if (bit_cnt == 7) state <= STOP;
                else bit_cnt <= bit_cnt + 1;
            end
            STOP: begin tx <= 1'b1; state <= IDLE; end
        endcase
    end
end`,
    signals: [
      { name: "clk",       type: "clk", wave: "ppppppppppppp" },
      { name: "baud_tick", type: "bit", wave: "0.1.1.1.1.1.1" },
      { name: "tx",        type: "bus", wave: "2.3.4444444.5", data: ["IDLE","START","D0..D7","","STOP"] },
      { name: "state",     type: "bus", wave: "2.33333333.2.", data: ["IDLE","DATA","IDLE"] }
    ]
  },
  {
    id: "async-fifo",
    file: "async_fifo.v",
    phase: "verilog",
    phaseLabel: "Verilog",
    tier: "Hard",
    title: "Asynchronous FIFO (CDC)",
    blurb: "Dual-clock parameterized async FIFO with Gray-coded pointers, 2-FF CDC synchronizers, and overflow/underflow flags.",
    built: "A parameterized asynchronous FIFO in Verilog bridging independent write and read clock domains using Gray-coded pointers, two-flop synchronizers, full/empty/overflow/underflow logic, and a reference-model Verilog testbench.",
    decision: "Converted pointers to Gray code before crossing clock domains through two-flop synchronizers so only a single bit ever toggles per edge — eliminating multi-bit CDC skew on full and empty detection.",
    concepts: ["Gray-coded pointers", "2-FF CDC synchronizers", "Full / empty / overflow flags", "Reference memory TB"],
    code: `// Gray-code next pointer + Cummings full/empty detection
wire [ADDR_W:0] wbin_next  = wbin + (winc & ~wfull);
wire [ADDR_W:0] wgray_next = (wbin_next >> 1) ^ wbin_next;
wire wfull_val = (wgray_next ==
    {~wq2_rptr[ADDR_W:ADDR_W-1], wq2_rptr[ADDR_W-2:0]});

// Write clock domain
always @(posedge wclk or negedge wrst_n) begin
    if (!wrst_n) begin
        wbin <= 0; wgray <= 0; wfull <= 0; overflow <= 0;
    end else begin
        if (winc && !wfull) mem[wbin[ADDR_W-1:0]] <= wdata;
        overflow <= (winc && wfull);
        wbin <= wbin_next; wgray <= wgray_next; wfull <= wfull_val;
    end
end

// Two-flop synchronizer: rgray -> wclk domain
always @(posedge wclk or negedge wrst_n) begin
    if (!wrst_n) {wq2_rptr, wq1_rptr} <= 0;
    else         {wq2_rptr, wq1_rptr} <= {wq1_rptr, rgray};
end`,
    signals: [
      { name: "wclk",      type: "clk", wave: "pppppppppppp" },
      { name: "wptr_gray", type: "bus", wave: "2.3.4.5.6...", data: ["000","001","011","010","110"] },
      { name: "rq2_wptr",  type: "bus", wave: "x..2.3.4.5.6", data: ["000","001","011","010","110"] },
      { name: "wfull",     type: "bit", wave: "0.......110." },
      { name: "rempty",    type: "bit", wave: "1110........" }
    ]
  },
  {
    id: "fifo-sv",
    file: "fifo_sv.sv",
    phase: "sv",
    phaseLabel: "SystemVerilog",
    tier: "Beginner",
    title: "Parameterized FIFO (SV)",
    blurb: "Classic FIFO rebuilt with logic, struct, and interface/modport — a direct before/after against Verilog.",
    built: "A parameterized synchronous FIFO redesigned in SystemVerilog — `logic` instead of wire/reg, a packed struct for the data packet, and an interface with modport connecting DUT to testbench.",
    decision: "Used $clog2(DEPTH) to auto-size pointer width for any depth, and always_ff instead of always — the tool now warns if a non-sequential assignment ever leaks into that block.",
    concepts: ["logic replacing wire/reg", "typedef struct packed", "interface + modport", "always_ff / always_comb"],
    code: `typedef struct packed {
    logic [7:0] data;
    logic       valid;
} fifo_pkt_t;

interface fifo_if #(parameter DEPTH=8) (input logic clk, rst_n);
    fifo_pkt_t  wdata, rdata;
    logic       push, pop, full, empty;

    modport dut (input  push, pop, wdata,
                 output full, empty, rdata);
    modport tb  (output push, pop, wdata,
                 input  full, empty, rdata);
endinterface

module fifo #(parameter DEPTH=8) (fifo_if.dut bus);
    fifo_pkt_t mem [0:DEPTH-1];
    logic [$clog2(DEPTH):0] wr_ptr, rd_ptr, count;

    always_ff @(posedge bus.clk or negedge bus.rst_n) begin
        if (!bus.rst_n) begin
            wr_ptr <= 0; rd_ptr <= 0; count <= 0;
        end else begin
            if (bus.push && !bus.full) begin
                mem[wr_ptr] <= bus.wdata;
                wr_ptr <= wr_ptr + 1; count <= count + 1;
            end
            if (bus.pop && !bus.empty) begin
                bus.rdata <= mem[rd_ptr];
                rd_ptr <= rd_ptr + 1; count <= count - 1;
            end
        end
    end
    assign bus.full  = (count == DEPTH);
    assign bus.empty = (count == 0);
endmodule`,
    signals: [
      { name: "clk",   type: "clk", wave: "ppppppppp" },
      { name: "push",  type: "bit", wave: "01.0.1.0." },
      { name: "pop",   type: "bit", wave: "0....01.0" },
      { name: "count", type: "bus", wave: "2.3.4.3.2", data: ["0","1","2","1","0"] }
    ]
  },
  {
    id: "sva-checker",
    file: "protocol_checker_sva.sv",
    phase: "sv",
    phaseLabel: "SystemVerilog",
    tier: "Medium",
    title: "Protocol Checker (SVA)",
    blurb: "Immediate + concurrent assertions watching a valid/ready handshake — bound in from outside the DUT.",
    built: "A handshake protocol checker for a valid/ready interface using immediate and concurrent SVA properties, plus cover properties to confirm corner cases were actually exercised.",
    decision: "Used `bind` to attach the checker instead of instantiating it inside the DUT — the checker travels with the verification environment and is reusable across any project using the same protocol, with zero edits to the RTL.",
    concepts: ["Immediate vs concurrent assertions", "|-> implication with ##[n:m] delay", "cover property", "bind statement"],
    code: `property valid_stable;
    @(posedge clk) disable iff (!rst_n)
    (valid && !ready) |=> valid;
endproperty
assert property (valid_stable)
    else $error("valid dropped before ready at t=%0t", $time);

property ready_timeout;
    @(posedge clk) disable iff (!rst_n)
    $rose(valid) |-> ##[1:8] ready;
endproperty
assert property (ready_timeout)
    else $error("ready timeout: no ack within 8 cycles");

cover property (@(posedge clk) $rose(valid) ##7 ready);

// attached without touching the DUT source
bind dut_top handshake_checker u_chk (
    .clk(clk), .rst_n(rst_n),
    .valid(m_valid), .ready(s_ready)
);`,
    signals: [
      { name: "clk",   type: "clk", wave: "pppppppppp" },
      { name: "valid", type: "bit", wave: "01......0." },
      { name: "ready", type: "bit", wave: "0....10..." },
      { name: "check", type: "bus", wave: "0.2222222.", data: ["watching ##[1:8]"] }
    ]
  },
  {
    id: "sv-uart-cov",
    file: "uart_cov_tb.sv",
    phase: "sv",
    phaseLabel: "SystemVerilog",
    tier: "Hard",
    title: "Constrained-Random TB + Coverage",
    blurb: "Full SV verification environment for the UART TX — randomized transactions, a queue-based scoreboard, functional coverage. Zero directed tests.",
    built: "A constrained-random testbench for the UART transmitter — a transaction class with weighted constraints, a covergroup tracking the full input space, and a queue-based scoreboard comparing sent vs. reconstructed bytes automatically.",
    decision: "Used a queue ($) in the scoreboard instead of a single expected-value register — it absorbs multiple in-flight transactions and stays correct regardless of pipeline depth or latency, where a single register silently passes or fails depending on timing.",
    concepts: ["rand class + dist constraints", "covergroup / coverpoint / cross", "Class-based driver", "Queue-based scoreboard"],
    code: `class uart_txn;
    rand logic [7:0] data;
    rand logic [1:0] gap;
    constraint c_gap  { gap inside {[1:4]}; }
    constraint c_data {
        data dist { [8'h00:8'h1F] := 10,   // control chars
                    [8'h20:8'h7E] := 60,   // printable ASCII
                    [8'hFF:8'hFF] := 30 }; // max value
    }
endclass

covergroup uart_cg;
    cp_data: coverpoint txn.data {
        bins ctrl  = { [8'h00:8'h1F] };
        bins ascii = { [8'h20:8'h7E] };
        bins high  = { [8'h7F:8'hFF] };
    }
    cp_gap: coverpoint txn.gap {
        bins short = {1}; bins long = {[2:4]};
    }
    cx: cross cp_data, cp_gap;
endgroup

class uart_scoreboard;
    logic [7:0] expected_q [$];
    function void write_expected(logic [7:0] data);
        expected_q.push_back(data);
    endfunction
    function void check_received(logic [7:0] data);
        logic [7:0] exp = expected_q.pop_front();
        if (data !== exp)
            $error("MISMATCH: got %0h expected %0h", data, exp);
    endfunction
endclass`,
    signals: [
      { name: "data",  type: "bus", wave: "2.3.4.2.3.", data: ["0x1F","0x41","0xFF","0x09","0x5A"] },
      { name: "gap",   type: "bus", wave: "2.2.3.3.2.", data: ["1","1","3","3","1"] },
      { name: "expected_q len", type: "bus", wave: "2.3.4.3.2.", data: ["0","1","2","1","0"] }
    ]
  },
  {
    id: "uvm-alu",
    file: "uvm_alu_scoreboard.sv",
    phase: "uvm",
    phaseLabel: "UVM",
    tier: "Beginner",
    title: "UVM TB — 4-bit ALU",
    blurb: "First full UVM environment: transaction, driver, monitor, scoreboard, two tests.",
    built: "A complete UVM testbench for the 4-bit ALU — rand transaction, driver, monitor, and a scoreboard with an independent functional reference model that flags every mismatch.",
    decision: "Wrote the reference model independently from the RTL rather than deriving it from the DUT source — a copied reference model just replicates the design's own bugs.",
    concepts: ["uvm_sequence_item + factory", "get_next_item / item_done", "analysis port broadcast", "raise/drop_objection"],
    code: `function void write(alu_txn txn);
    logic [4:0] exp;
    case (txn.op)
        3'b000: exp = txn.a + txn.b;
        3'b001: exp = txn.a - txn.b;
        3'b010: exp = {1'b0, txn.a & txn.b};
        3'b011: exp = {1'b0, txn.a | txn.b};
        3'b100: exp = {1'b0, txn.a ^ txn.b};
        default: exp = 0;
    endcase
    if (txn.result !== exp[3:0] || txn.carry !== exp[4])
        \`uvm_error("SB", $sformatf(
            "op=%0b a=%0h b=%0h got=%0h exp=%0h",
            txn.op, txn.a, txn.b, txn.result, exp[3:0]))
endfunction`,
    signals: [
      { name: "seq -> drv", type: "bus", wave: "2.3.4.5.", data: ["txn1","txn2","txn3","txn4"] },
      { name: "drv -> DUT", type: "bit", wave: "0101010." },
      { name: "mon -> SB",  type: "bus", wave: "0.2.3.4.", data: ["chk1","chk2","chk3"] },
      { name: "pass/fail",  type: "bus", wave: "0..2.2.2", data: ["PASS","PASS","PASS"] }
    ]
  },
  {
    id: "uvm-fifo",
    file: "uvm_fifo_env.sv",
    phase: "uvm",
    phaseLabel: "UVM",
    tier: "Medium",
    title: "UVM Env — Synchronous FIFO",
    blurb: "Dual-agent environment: constrained-random write/read sequences and a queue-based scoreboard.",
    built: "A UVM environment for the synchronous FIFO with independent write/read sequences, three test classes (normal, overflow attempt, simultaneous push+pop), and a queue-based scoreboard.",
    decision: "Split the scoreboard into two analysis imports — push and pop — sharing one reference queue. Push transactions enqueue; pop transactions dequeue and compare, with zero timing logic needed.",
    concepts: ["uvm_analysis_imp_push / _pop", "Queue-based reference model", "uvm_config_db virtual interface", "Coverage in the monitor"],
    code: `class fifo_scoreboard extends uvm_scoreboard;
    uvm_analysis_imp_push #(fifo_txn, fifo_scoreboard) push_imp;
    uvm_analysis_imp_pop  #(fifo_txn, fifo_scoreboard) pop_imp;
    fifo_pkt_t ref_q[$];

    function void write_push(fifo_txn txn);
        if (!txn.full_flag) ref_q.push_back(txn.wdata);
    endfunction

    function void write_pop(fifo_txn txn);
        fifo_pkt_t exp;
        if (!txn.empty_flag) begin
            exp = ref_q.pop_front();
            if (txn.rdata !== exp)
                \`uvm_error("SB", $sformatf(
                    "FIFO mismatch: got=%p exp=%p", txn.rdata, exp))
        end
    endfunction
endclass`,
    signals: [
      { name: "push",      type: "bit", wave: "01.1.0.0.0" },
      { name: "pop",       type: "bit", wave: "0..0.1.1.1" },
      { name: "ref_q len", type: "bus", wave: "2.3.4.3.2.", data: ["0","1","2","1","0"] }
    ]
  },
  {
    id: "uvm-uart",
    file: "uvm_uart_tb.sv",
    phase: "uvm",
    phaseLabel: "UVM",
    tier: "Hard",
    title: "UVM TB — UART (Coverage-Closed)",
    blurb: "Virtual sequencer, TX/RX agents, and a run_phase that doesn't stop until coverage says so.",
    built: "A full UVM testbench for the UART transmitter — a virtual sequencer coordinating TX/RX agents, coverage integrated directly into the monitor, and a report_phase that fails the test if coverage closure isn't reached.",
    decision: "run_phase loops `while (coverage < 99.0)` instead of a fixed transaction count — 'done' is defined by coverage, not by time or a number picked in advance.",
    concepts: ["Virtual sequencer", "Coverage-driven test closure", "uvm_reg-adjacent reporting", "Objection-based synchronization"],
    code: `task run_phase(uvm_phase phase);
    uart_random_seq seq;
    phase.raise_objection(this);

    while (env.cov_collector.get_coverage() < 99.0) begin
        seq = uart_random_seq::type_id::create("seq");
        seq.start(env.vsqr.tx_sqr);
    end

    phase.drop_objection(this);
endtask

function void report_phase(uvm_phase phase);
    real cov = env.cov_collector.get_coverage();
    if (cov < 99.0)
        \`uvm_fatal("COV", $sformatf("Coverage closure FAILED: %.1f%%", cov))
    else
        \`uvm_info("COV", $sformatf("Coverage PASSED: %.1f%%", cov), UVM_NONE)
endfunction`,
    signals: [
      { name: "coverage %", type: "bus", wave: "2.3.4.5.6.", data: ["40","62","78","91","99"] },
      { name: "tx_sqr",     type: "bit", wave: "01.01.01.0" },
      { name: "rx_mon",     type: "bit", wave: "0.10.10.10" },
      { name: "objection",  type: "bit", wave: "01........" }
    ]
  }
];

const PHASE_META = {
  verilog: { label: "Verilog",       color: "var(--phase-verilog)", hexLight: "#c86d1a", hexDark: "#f2a65a" },
  sv:      { label: "SystemVerilog", color: "var(--phase-sv)",      hexLight: "#0c8588", hexDark: "#3ad5cc" },
  uvm:     { label: "UVM",           color: "var(--phase-uvm)",     hexLight: "#2457d6", hexDark: "#6aa4ff" }
};
