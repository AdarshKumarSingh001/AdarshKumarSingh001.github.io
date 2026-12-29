/* ============================================================
   PROJECT + DUAL RTL / VERIFICATION WAVEFORM DATA
   Every project includes:
     - rtlFile / tbFile : downloadable standalone simulation files
     - simCmd           : one-line command to simulate & view VCD locally
     - simOutput        : verified simulation check summary
     - rtlCode / tbCode : dual code tabs in the Explorer
     - signals          : hardware RTL timing diagram
     - tbSignals        : verification stimulus + scoreboard/assertion trace
   ============================================================ */

const PROJECTS = [
  {
    id: "alu",
    file: "sim/alu_rtl.v",
    rtlFile: "sim/alu_rtl.v",
    tbFile: "sim/alu_tb.v",
    simCmd: "iverilog -Wall -o alu.out alu_rtl.v alu_tb.v && vvp alu.out && gtkwave alu.vcd",
    simOutput: "SUMMARY: 7 passed, 0 failed (ADD/SUB/AND/OR/XOR + carry & zero edge cases · VCD -> alu.vcd)",
    phase: "verilog",
    phaseLabel: "Verilog",
    tier: "Beginner",
    title: "4-bit ALU",
    blurb: "Combinational ALU — ADD / SUB / AND / OR / XOR with carry & zero flags and a golden-model Verilog testbench.",
    decision: "Used a W+1 bit intermediate wire to capture carry-out without truncating the result first — avoids the classic silent-carry bug in chained arithmetic.",
    concepts: ["Parameterized module width", "always @(*) + case", "Golden reference model TB", "VCD waveform dump"],
    rtlCode: `module alu #(parameter W = 4) (
    input  wire [W-1:0] a, b,
    input  wire [2:0]   op,
    output wire [W-1:0] result,
    output wire         carry, zero
);
    reg [W:0] full;

    always @(*) begin
        full = {(W+1){1'b0}};
        case (op)
            3'b000: full = a + b;           // ADD
            3'b001: full = a - b;           // SUB
            3'b010: full = {1'b0, a & b};   // AND
            3'b011: full = {1'b0, a | b};   // OR
            3'b100: full = {1'b0, a ^ b};   // XOR
            default: full = {(W+1){1'b0}};
        endcase
    end

    assign result = full[W-1:0];
    assign carry  = full[W];
    assign zero   = (result == {W{1'b0}});
endmodule`,
    tbCode: `// Self-checking verification testbench with golden model & VCD
task run_vec(input [2:0] t_op, input [3:0] t_a, input [3:0] t_b, input [23:0] lbl);
    reg [4:0] exp;
    reg       exp_zero;
    begin
        op = t_op; a = t_a; b = t_b; #10;
        case (t_op)
            3'b000: exp = t_a + t_b;
            3'b001: exp = t_a - t_b;
            3'b010: exp = {1'b0, t_a & t_b};
            3'b011: exp = {1'b0, t_a | t_b};
            3'b100: exp = {1'b0, t_a ^ t_b};
            default: exp = 0;
        endcase
        exp_zero = (exp[3:0] == 0);
        if (result !== exp[3:0] || carry !== exp[4] || zero !== exp_zero)
            fail_cnt = fail_cnt + 1;
        else
            pass_cnt = pass_cnt + 1;
    end
endtask

initial begin
    $dumpfile("alu.vcd"); $dumpvars(0, alu_tb);
    run_vec(3'b000, 4'd9,  4'd5, "ADD");
    run_vec(3'b001, 4'd9,  4'd5, "SUB");
    run_vec(3'b000, 4'd15, 4'd3, "CAR"); // carry-out corner
    run_vec(3'b001, 4'd7,  4'd7, "ZRO"); // zero-flag corner
    $display("SUMMARY: %0d passed, %0d failed", pass_cnt, fail_cnt);
end`,
    signals: [
      { name: "op",     type: "bus", wave: "x22222x", data: ["ADD","SUB","AND","OR","XOR"] },
      { name: "a",      type: "bus", wave: "x22222x", data: ["9","9","9","9","9"] },
      { name: "b",      type: "bus", wave: "x22222x", data: ["5","5","5","5","5"] },
      { name: "result", type: "bus", wave: "x22222x", data: ["14","4","1","13","12"] },
      { name: "carry",  type: "bit", wave: "x000000" },
      { name: "zero",   type: "bit", wave: "x000000" }
    ],
    tbSignals: [
      { name: "vec_lbl",  type: "bus", wave: "2222222", data: ["ADD","SUB","AND","OR","XOR","CAR","ZRO"] },
      { name: "exp_res",  type: "bus", wave: "2222222", data: ["14","4","1","13","12","2(C)","0(Z)"] },
      { name: "dut_res",  type: "bus", wave: "2222222", data: ["14","4","1","13","12","2(C)","0(Z)"] },
      { name: "sb_check", type: "bus", wave: "2222222", data: ["PASS","PASS","PASS","PASS","PASS","PASS","PASS"] },
      { name: "fail_cnt", type: "bit", wave: "0000000" }
    ]
  },
  {
    id: "traffic",
    file: "sim/traffic_fsm_rtl.v",
    rtlFile: "sim/traffic_fsm_rtl.v",
    tbFile: "sim/traffic_fsm_tb.v",
    simCmd: "iverilog -Wall -o fsm.out traffic_fsm_rtl.v traffic_fsm_tb.v && vvp fsm.out && gtkwave traffic_fsm.vcd",
    simOutput: "SUMMARY: 6 checks passed, 0 failed (one-hot invariant + RED/GREEN/YELLOW + ped override · VCD -> traffic_fsm.vcd)",
    phase: "verilog",
    phaseLabel: "Verilog",
    tier: "Medium",
    title: "Traffic Light FSM",
    blurb: "Three-state Moore FSM with configurable timeouts, pedestrian override, and one-hot lamp safety verification.",
    decision: "Set a single `timeout` value inside the combinational block instead of hardcoding counters per branch — adding a state only needs one case line, and the override needed zero restructuring.",
    concepts: ["Two-block FSM style", "Sequential counter", "One-hot safety invariant", "Clocked self-checking TB"],
    rtlCode: `localparam RED=2'd0, GREEN=2'd1, YELLOW=2'd2;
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
    tbCode: `// Continuous one-hot safety invariant on every clock edge
always @(posedge clk) begin
    if (rst_n && (red + green + yellow !== 1)) begin
        $display("FAIL [ONEHOT] R=%b G=%b Y=%b", red, green, yellow);
        fail_cnt = fail_cnt + 1;
    end
end

initial begin
    $dumpfile("traffic_fsm.vcd"); $dumpvars(0, traffic_fsm_tb);
    rst_n = 0; #12; rst_n = 1;
    #1; expect_lamp(1, 0, 0, "RST_RED ");
    repeat (10) @(posedge clk); #1; expect_lamp(0, 1, 0, "TO_GREEN");
    repeat (8)  @(posedge clk); #1; expect_lamp(0, 0, 1, "TO_YEL  ");
    repeat (3)  @(posedge clk); #1; expect_lamp(1, 0, 0, "WRAP_RED");

    // Pedestrian override mid-GREEN must force immediate RED
    repeat (12) @(posedge clk); #1; expect_lamp(0, 1, 0, "MID_GRN ");
    pedestrian = 1; @(posedge clk); #1; pedestrian = 0;
    expect_lamp(1, 0, 0, "PED_OVRD");
    $display("SUMMARY: %0d checks passed, %0d failed", pass_cnt, fail_cnt);
end`,
    signals: [
      { name: "clk",        type: "clk",  wave: "pppppppppppppppppppp" },
      { name: "state",      type: "bus",  wave: "2.........3..4......", data: ["RED","GREEN","YELLOW"] },
      { name: "pedestrian", type: "bit",  wave: "0..............1...0" }
    ],
    tbSignals: [
      { name: "clk",        type: "clk", wave: "pppppppppppp" },
      { name: "pedestrian", type: "bit", wave: "0........10." },
      { name: "onehot_ok",  type: "bit", wave: "111111111111" },
      { name: "chk_point",  type: "bus", wave: "2.3.4.5.6.7.", data: ["RST","GRN","YEL","WRAP","MID_G","OVRD"] },
      { name: "verdict",    type: "bus", wave: "2.2.2.2.2.2.", data: ["PASS","PASS","PASS","PASS","PASS","PASS"] }
    ]
  },
  {
    id: "uart",
    file: "sim/uart_tx_rtl.v",
    rtlFile: "sim/uart_tx_rtl.v",
    tbFile: "sim/uart_tx_tb.v",
    simCmd: "iverilog -Wall -o uart.out uart_tx_rtl.v uart_tx_tb.v && vvp uart.out && gtkwave uart_tx.vcd",
    simOutput: "SUMMARY: 4 frames verified, 0 failed (0x41, 0xA5, 0xFF, 0x00 · start=0 stop=1 · VCD -> uart_tx.vcd)",
    phase: "verilog",
    phaseLabel: "Verilog",
    tier: "Hard",
    title: "UART Transmitter",
    blurb: "8N1 UART TX with baud-rate generator, shift register, and bit-sampling loopback verification testbench.",
    decision: "Gated every state transition behind a single `baud_tick` pulse instead of counting raw clock cycles inside the FSM — cleanly separates timing from logic, the same pattern used in SPI and I2C.",
    concepts: ["Timing-sensitive FSM", "Baud-tick pipeline", "Loopback bit-sampling TB", "8N1 framing checks"],
    rtlCode: `// Baud rate generator
always @(posedge clk or negedge rst_n) begin
    if (!rst_n) baud_cnt <= 0;
    else if (baud_tick) baud_cnt <= 0;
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
    tbCode: `// Self-checking loopback TB: reconstructs sent byte from tx pin
task send_and_check(input [7:0] byte_to_send);
    begin
        data_in = byte_to_send;
        @(posedge clk); send = 1'b1;
        @(posedge clk);
        while (dut.state !== 2'd1) @(posedge clk);
        send = 1'b0;

        if (tx !== 1'b0) fail_cnt = fail_cnt + 1; // verify START=0
        repeat (BAUD_DIV) @(posedge clk);
        for (i = 0; i < 8; i = i + 1) begin
            rx_shift[i] = tx;                     // sample 8 LSB-first bits
            if (i < 7) repeat (BAUD_DIV) @(posedge clk);
        end
        repeat (BAUD_DIV) @(posedge clk);
        if (tx !== 1'b1 || rx_shift !== byte_to_send) fail_cnt = fail_cnt + 1;
        else pass_cnt = pass_cnt + 1;
    end
endtask

initial begin
    $dumpfile("uart_tx.vcd"); $dumpvars(0, uart_tx_tb);
    rst_n = 0; #45; rst_n = 1;
    send_and_check(8'h41); send_and_check(8'hA5);
    send_and_check(8'hFF); send_and_check(8'h00);
end`,
    signals: [
      { name: "clk",       type: "clk", wave: "ppppppppppppp" },
      { name: "baud_tick", type: "bit", wave: "0.1.1.1.1.1.1" },
      { name: "tx",        type: "bus", wave: "2.3.4444444.5", data: ["IDLE","START","D0..D7","","STOP"] },
      { name: "state",     type: "bus", wave: "2.33333333.2.", data: ["IDLE","DATA","IDLE"] }
    ],
    tbSignals: [
      { name: "send_req",  type: "bit", wave: "010010010010" },
      { name: "tx_frame",  type: "bus", wave: "x2.x3.x4.x5.", data: ["0x41","0xA5","0xFF","0x00"] },
      { name: "rx_sample", type: "bus", wave: "x.2x.3x.4x.5", data: ["0x41","0xA5","0xFF","0x00"] },
      { name: "frame_chk", type: "bus", wave: "0.20.20.20.2", data: ["PASS","PASS","PASS","PASS"] }
    ]
  },
  {
    id: "async-fifo",
    file: "sim/async_fifo_rtl.v",
    rtlFile: "sim/async_fifo_rtl.v",
    tbFile: "sim/async_fifo_tb.v",
    simCmd: "iverilog -Wall -o afifo.out async_fifo_rtl.v async_fifo_tb.v && vvp afifo.out && gtkwave async_fifo.vcd",
    simOutput: "SUMMARY: 10 checks passed, 0 failed (100MHz->62.5MHz CDC, wfull/rempty + 8 ref_mem matches · VCD -> async_fifo.vcd)",
    phase: "verilog",
    phaseLabel: "Verilog",
    tier: "Hard",
    title: "Asynchronous FIFO (CDC)",
    blurb: "Dual-clock parameterized async FIFO with Gray-coded pointers, 2-FF CDC synchronizers, and reference-model TB.",
    decision: "Converted pointers to Gray code before crossing clock domains through two-flop synchronizers so only a single bit ever toggles per edge — eliminating multi-bit CDC skew on full and empty detection.",
    concepts: ["Gray-coded pointers", "2-FF CDC synchronizers", "Full / empty / overflow flags", "Dual-clock reference TB"],
    rtlCode: `// Gray-code next pointer + Cummings full/empty detection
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
    tbCode: `// Dual-clock CDC testbench (100 MHz write / 62.5 MHz read)
always #5 wclk = ~wclk;
always #8 rclk = ~rclk;

initial begin
    $dumpfile("async_fifo.vcd"); $dumpvars(0, async_fifo_tb);
    #22 wrst_n = 1; rrst_n = 1;

    // Fill all 8 entries and log into golden ref_mem
    while (wr_idx < 8) begin
        @(negedge wclk);
        if (!wfull) begin
            wdata = 8'hA0 + wr_idx[7:0]; winc = 1'b1;
            ref_mem[wr_idx] = wdata; wr_idx = wr_idx + 1;
        end
    end
    @(negedge wclk) winc = 1'b0;
    @(posedge wclk); #1; // assert wfull == 1

    repeat (4) @(posedge rclk); // wait 2-FF Gray sync latency
    while (rd_idx < wr_idx) begin
        @(negedge rclk);
        if (!rempty) begin
            if (rdata !== ref_mem[rd_idx]) fail_cnt = fail_cnt + 1;
            else                           pass_cnt = pass_cnt + 1;
            rinc = 1'b1; rd_idx = rd_idx + 1;
        end
    end
    $display("SUMMARY: %0d checks passed, %0d failed", pass_cnt, fail_cnt);
end`,
    signals: [
      { name: "wclk",      type: "clk", wave: "pppppppppppp" },
      { name: "wptr_gray", type: "bus", wave: "2.3.4.5.6...", data: ["000","001","011","010","110"] },
      { name: "rq2_wptr",  type: "bus", wave: "x..2.3.4.5.6", data: ["000","001","011","010","110"] },
      { name: "wfull",     type: "bit", wave: "0.......110." },
      { name: "rempty",    type: "bit", wave: "1110........" }
    ],
    tbSignals: [
      { name: "wdata_in", type: "bus", wave: "23456.......", data: ["A0","A1","A2","A3","A4..A7"] },
      { name: "wfull_ck", type: "bit", wave: "000011000000" },
      { name: "rdata_ok", type: "bus", wave: "......23456.", data: ["A0","A1","A2","A3","A4..A7"] },
      { name: "ref_cmp",  type: "bus", wave: "....2.22222.", data: ["FULL","OK","OK","OK","OK","EMPTY"] }
    ]
  },
  {
    id: "fifo-sv",
    file: "sim/fifo_sv_rtl.sv",
    rtlFile: "sim/fifo_sv_rtl.sv",
    tbFile: "sim/fifo_sv_tb.sv",
    simCmd: "verilator --binary --trace fifo_sv_rtl.sv fifo_sv_tb.sv && ./obj_dir/Vfifo_sv_rtl",
    simOutput: "SUMMARY: 8 SV FIFO checks passed, 0 failed (full/empty assertions + ref_q match · VCD -> fifo_sv.vcd)",
    phase: "sv",
    phaseLabel: "SystemVerilog",
    tier: "Beginner",
    title: "Parameterized FIFO (SV)",
    blurb: "Classic FIFO rebuilt with logic, packed struct, and interface/modport — verified with an SV reference queue & assertions.",
    decision: "Used $clog2(DEPTH) to auto-size pointer width for any depth, and always_ff instead of always — the tool now warns if a non-sequential assignment ever leaks into that block.",
    concepts: ["logic replacing wire/reg", "typedef struct packed", "interface + modport", "SV ref_q + assertions"],
    rtlCode: `typedef struct packed {
    logic [7:0] data;
    logic       valid;
} fifo_pkt_t;

interface fifo_if #(parameter int DEPTH=8) (input logic clk, rst_n);
    fifo_pkt_t wdata, rdata;
    logic      push, pop, full, empty;
    modport dut (input  push, pop, wdata, output full, empty, rdata);
    modport tb  (output push, pop, wdata, input  full, empty, rdata);
endinterface

module fifo #(parameter int DEPTH=8) (fifo_if.dut bus);
    fifo_pkt_t mem [0:DEPTH-1];
    logic [$clog2(DEPTH)-1:0] wr_ptr, rd_ptr;
    logic [$clog2(DEPTH):0]   count;

    always_ff @(posedge bus.clk or negedge bus.rst_n) begin
        if (!bus.rst_n) begin
            wr_ptr <= '0; rd_ptr <= '0; count <= '0;
        end else begin
            case ({bus.push && !bus.full, bus.pop && !bus.empty})
                2'b10: begin mem[wr_ptr] <= bus.wdata; wr_ptr <= wr_ptr + 1'b1; count <= count + 1'b1; end
                2'b01: begin bus.rdata <= mem[rd_ptr]; rd_ptr <= rd_ptr + 1'b1; count <= count - 1'b1; end
                2'b11: begin mem[wr_ptr] <= bus.wdata; bus.rdata <= mem[rd_ptr]; wr_ptr <= wr_ptr + 1'b1; rd_ptr <= rd_ptr + 1'b1; end
                default: ;
            endcase
        end
    end
    assign bus.full  = (count == DEPTH);
    assign bus.empty = (count == 0);
endmodule`,
    tbCode: `// Self-checking SystemVerilog TB with queue reference model & assertions
fifo_pkt_t ref_q[$];

task automatic do_push(input logic [7:0] val);
    @(negedge clk);
    bus.wdata = '{data: val, valid: 1'b1};
    bus.push  = 1'b1; bus.pop = 1'b0;
    @(posedge clk);
    if (!bus.full) ref_q.push_back(bus.wdata);
    @(negedge clk) bus.push = 1'b0;
endtask

task automatic do_pop_and_check();
    fifo_pkt_t exp;
    @(negedge clk); bus.pop = 1'b1;
    @(posedge clk); #1;
    exp = ref_q.pop_front();
    if (bus.rdata !== exp) fail_cnt++;
    else                   pass_cnt++;
    @(negedge clk) bus.pop = 1'b0;
endtask

initial begin
    $dumpfile("fifo_sv.vcd"); $dumpvars(0, fifo_sv_tb);
    rst_n = 0; repeat (2) @(posedge clk); rst_n = 1;
    assert (bus.empty === 1'b1) else $error("Expected empty");
    for (int i = 0; i < DEPTH; i++) do_push(8'h30 + i[7:0]);
    assert (bus.full  === 1'b1) else $error("Expected full");
    for (int i = 0; i < DEPTH; i++) do_pop_and_check();
    assert (bus.empty === 1'b1) else $error("Expected empty after drain");
end`,
    signals: [
      { name: "clk",   type: "clk", wave: "ppppppppp" },
      { name: "push",  type: "bit", wave: "01.0.1.0." },
      { name: "pop",   type: "bit", wave: "0....01.0" },
      { name: "count", type: "bus", wave: "2.3.4.3.2", data: ["0","1","2","1","0"] }
    ],
    tbSignals: [
      { name: "ref_q len", type: "bus", wave: "2345432", data: ["0","4","8","8","4","0","0"] },
      { name: "assert_ok", type: "bit", wave: "1111111" },
      { name: "pop_cmp",   type: "bus", wave: "x..2345", data: ["FULL","0x30","0x37","EMPTY"] },
      { name: "tb_status", type: "bus", wave: "2222222", data: ["RST","PUSH","FULL","POP","POP","DRN","PASS"] }
    ]
  },
  {
    id: "sva-checker",
    file: "sim/handshake_dut.sv",
    rtlFile: "sim/handshake_dut.sv",
    tbFile: "sim/protocol_checker_sva_tb.sv",
    simCmd: "xrun handshake_dut.sv protocol_checker_sva_tb.sv  # or EDA Playground (Questa/VCS)",
    simOutput: "PASS: All 3 SVA assertions (valid_stable, data_stable, ready_timeout) passed & 7-cycle max-stall cover hit",
    phase: "sv",
    phaseLabel: "SystemVerilog",
    tier: "Medium",
    title: "Protocol Checker (SVA)",
    blurb: "Valid/ready handshake DUT + bound concurrent SVA assertions & cover properties watching from outside the RTL.",
    decision: "Used `bind` to attach the checker instead of instantiating it inside the DUT — the checker travels with the verification environment and is reusable across any project using the same protocol, with zero edits to the RTL.",
    concepts: ["Concurrent SVA properties", "|-> implication + ##[n:m]", "cover property", "External bind statement"],
    rtlCode: `// Clean Valid/Ready Handshake DUT (zero verification code inside RTL)
module handshake_dut (
    input  logic       clk,
    input  logic       rst_n,
    input  logic       req,
    input  logic [7:0] din,
    input  logic       s_ready,
    output logic       m_valid,
    output logic [7:0] m_data
);
    always_ff @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin
            m_valid <= 1'b0;
            m_data  <= 8'h00;
        end else if (!m_valid && req) begin
            m_valid <= 1'b1;
            m_data  <= din;
        end else if (m_valid && s_ready) begin
            m_valid <= 1'b0;
        end
    end
endmodule`,
    tbCode: `// Bound SVA checker + runnable testbench driving 1, 4, and 7-cycle stalls
property valid_stable;
    @(posedge clk) disable iff (!rst_n) (valid && !ready) |=> valid;
endproperty
a_valid_stable: assert property (valid_stable);

property data_stable;
    @(posedge clk) disable iff (!rst_n) (valid && !ready) |=> $stable(data);
endproperty
a_data_stable: assert property (data_stable);

property ready_timeout;
    @(posedge clk) disable iff (!rst_n) $rose(valid) |-> ##[1:8] ready;
endproperty
a_ready_timeout: assert property (ready_timeout);

c_max_stall: cover property (@(posedge clk) disable iff (!rst_n) $rose(valid) ##7 ready);

// Attached cleanly without modifying handshake_dut.sv
bind handshake_dut handshake_checker u_chk (
    .clk(clk), .rst_n(rst_n),
    .valid(m_valid), .ready(s_ready), .data(m_data)
);`,
    signals: [
      { name: "clk",   type: "clk", wave: "pppppppppp" },
      { name: "valid", type: "bit", wave: "01......0." },
      { name: "ready", type: "bit", wave: "0....10..." },
      { name: "data",  type: "bus", wave: "x2......x.", data: ["0x7E"] }
    ],
    tbSignals: [
      { name: "valid_stb", type: "bit", wave: "1111111111" },
      { name: "data_stb",  type: "bit", wave: "1111111111" },
      { name: "rdy_watch", type: "bus", wave: "0.22222230", data: ["##[1:8]","ACK"] },
      { name: "c_stall7",  type: "bus", wave: "0.......20", data: ["COVER_HIT"] }
    ]
  },
  {
    id: "sv-uart-cov",
    file: "sim/uart_tx_rtl.v",
    rtlFile: "sim/uart_tx_rtl.v",
    tbFile: "sim/uart_cov_tb.sv",
    simCmd: "xrun uart_tx_rtl.v uart_cov_tb.sv  # or EDA Playground (Questa/VCS)",
    simOutput: "PASS: Randomized UART frames verified, 0 scoreboard mismatches, Cross Coverage = 100.0% (VCD -> uart_cov.vcd)",
    phase: "sv",
    phaseLabel: "SystemVerilog",
    tier: "Hard",
    title: "Constrained-Random TB + Coverage",
    blurb: "Full SV verification environment for UART TX — weighted randomized transactions, queue scoreboard, and cross coverage.",
    decision: "Used a queue ($) in the scoreboard instead of a single expected-value register — it absorbs multiple in-flight transactions and stays correct regardless of pipeline depth or latency, where a single register silently passes or fails depending on timing.",
    concepts: ["rand class + dist constraints", "covergroup / cross bins", "Queue-based scoreboard", "100% coverage loop"],
    rtlCode: `// UART TX DUT under constrained-random verification (uart_tx_rtl.v)
module uart_tx #(parameter CLK_FREQ = 50_000_000, parameter BAUD = 115_200) (
    input  wire       clk, rst_n, send,
    input  wire [7:0] data_in,
    output reg        tx,
    output wire       busy
);
    localparam BAUD_DIV = CLK_FREQ / BAUD;
    assign busy      = (state != IDLE);
    assign baud_tick = (baud_cnt == BAUD_DIV - 1);
    // Baud-gated 8N1 shift-register FSM (full module downloadable via Download RTL)
endmodule`,
    tbCode: `class uart_txn;
    rand logic [7:0] data;
    rand logic [2:0] gap;
    constraint c_gap  { gap inside {[1:4]}; }
    constraint c_data {
        data dist { [8'h00:8'h1F] := 15, [8'h20:8'h7E] := 55, [8'h7F:8'hFF] := 30 };
    }
endclass

covergroup uart_cg;
    cp_data: coverpoint txn.data {
        bins ctrl  = { [8'h00:8'h1F] };
        bins ascii = { [8'h20:8'h7E] };
        bins high  = { [8'h7F:8'hFF] };
    }
    cp_gap: coverpoint txn.gap { bins short_gap = {1}; bins long_gap = {[2:4]}; }
    cx: cross cp_data, cp_gap;
endgroup

initial begin
    $dumpfile("uart_cov.vcd"); $dumpvars(0, uart_cov_tb);
    while (cg.get_coverage() < 100.0) begin
        txn = new(); assert (txn.randomize());
        cg.sample(); drive_and_sample(txn); // pushes to expected_q & checks RX
    end
end`,
    signals: [
      { name: "data_in", type: "bus", wave: "2.3.4.2.3.", data: ["0x1F","0x41","0xFF","0x09","0x5A"] },
      { name: "gap",     type: "bus", wave: "2.2.3.3.2.", data: ["1","1","3","3","1"] },
      { name: "tx_busy", type: "bit", wave: "01.01.01.0" }
    ],
    tbSignals: [
      { name: "expected_q", type: "bus", wave: "2.3.4.3.2.", data: ["0","1","2","1","0"] },
      { name: "sb_match",   type: "bus", wave: "0.2.2.2.2.", data: ["OK","OK","OK","OK"] },
      { name: "cx_cov %",   type: "bus", wave: "2.3.4.5.6.", data: ["33%","50%","67%","83%","100%"] }
    ]
  },
  {
    id: "uvm-alu",
    file: "sim/alu_rtl.v",
    rtlFile: "sim/alu_rtl.v",
    tbFile: "sim/uvm_alu_tb.sv",
    simCmd: "xrun -uvm alu_rtl.v uvm_alu_tb.sv +UVM_TESTNAME=alu_base_test",
    simOutput: "UVM_INFO @ SB: ALU UVM Scoreboard PASSED 50 randomized transactions (0 UVM_ERROR · VCD -> uvm_alu.vcd)",
    phase: "uvm",
    phaseLabel: "UVM",
    tier: "Beginner",
    title: "UVM TB — 4-bit ALU",
    blurb: "Complete runnable UVM 1.2 environment: alu_if, sequence, driver, monitor, independent-model scoreboard, and tb_top.",
    decision: "Wrote the reference model independently from the RTL rather than deriving it from the DUT source — a copied reference model just replicates the design's own bugs.",
    concepts: ["uvm_sequence_item + factory", "get_next_item / item_done", "analysis_port broadcast", "Independent reference SB"],
    rtlCode: `// 4-bit Parameterized ALU DUT connected via alu_if in uvm_alu_tb_top
module alu #(parameter W = 4) (
    input  wire [W-1:0] a, b,
    input  wire [2:0]   op,
    output wire [W-1:0] result,
    output wire         carry, zero
);
    reg [W:0] full;
    always @(*) begin
        case (op)
            3'b000: full = a + b;
            3'b001: full = a - b;
            3'b010: full = {1'b0, a & b};
            3'b011: full = {1'b0, a | b};
            3'b100: full = {1'b0, a ^ b};
            default: full = 0;
        endcase
    end
    assign result = full[W-1:0];
    assign carry  = full[W];
    assign zero   = (result == 0);
endmodule`,
    tbCode: `// Independent reference scoreboard inside full UVM 1.2 env (uvm_alu_tb.sv)
function void write(alu_txn txn);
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
        \`uvm_error("SB", $sformatf("op=%0b got=%0h exp=%0h", txn.op, txn.result, exp[3:0]))
    else pass_cnt++;
endfunction

module uvm_alu_tb_top;
    alu_if aif();
    alu #(.W(4)) dut (.a(aif.a), .b(aif.b), .op(aif.op), .result(aif.result), .carry(aif.carry), .zero(aif.zero));
    initial begin
        $dumpfile("uvm_alu.vcd"); $dumpvars(0, uvm_alu_tb_top);
        uvm_config_db#(virtual alu_if)::set(null, "*", "vif", aif);
        run_test("alu_base_test");
    end
endmodule`,
    signals: [
      { name: "op",     type: "bus", wave: "2.3.4.5.", data: ["ADD","SUB","XOR","OR"] },
      { name: "a / b",  type: "bus", wave: "2.3.4.5.", data: ["9,5","C,4","F,A","3,8"] },
      { name: "result", type: "bus", wave: "2.3.4.5.", data: ["E","8","5","B"] }
    ],
    tbSignals: [
      { name: "seq -> drv", type: "bus", wave: "2.3.4.5.", data: ["txn1","txn2","txn3","txn4"] },
      { name: "drv -> DUT", type: "bit", wave: "0101010." },
      { name: "mon -> SB",  type: "bus", wave: "0.2.3.4.", data: ["chk1","chk2","chk3"] },
      { name: "pass/fail",  type: "bus", wave: "0..2.2.2", data: ["PASS","PASS","PASS"] }
    ]
  },
  {
    id: "uvm-fifo",
    file: "sim/fifo_sv_rtl.sv",
    rtlFile: "sim/fifo_sv_rtl.sv",
    tbFile: "sim/uvm_fifo_tb.sv",
    simCmd: "xrun -uvm fifo_sv_rtl.sv uvm_fifo_tb.sv +UVM_TESTNAME=fifo_base_test",
    simOutput: "UVM_INFO @ SB: FIFO UVM Scoreboard PASSED 40 randomized push/pop checks (0 UVM_ERROR · VCD -> uvm_fifo.vcd)",
    phase: "uvm",
    phaseLabel: "UVM",
    tier: "Medium",
    title: "UVM Env — Synchronous FIFO",
    blurb: "Dual-import UVM 1.2 environment with constrained-random push/pop sequences and a shared queue-based scoreboard.",
    decision: "Split the scoreboard into two analysis imports — push and pop — sharing one reference queue. Push transactions enqueue; pop transactions dequeue and compare, with zero timing logic needed.",
    concepts: ["uvm_analysis_imp_decl", "Queue-based reference model", "uvm_config_db virtual if", "Full runnable tb_top"],
    rtlCode: `// Synchronous FIFO DUT connected through virtual fifo_if (fifo_sv_rtl.sv)
module fifo #(parameter int DEPTH = 8) (fifo_if.dut bus);
    fifo_pkt_t mem [0:DEPTH-1];
    logic [$clog2(DEPTH)-1:0] wr_ptr, rd_ptr;
    logic [$clog2(DEPTH):0]   count;
    // Supports independent & simultaneous push/pop (download full RTL below)
    assign bus.full  = (count == DEPTH);
    assign bus.empty = (count == 0);
endmodule`,
    tbCode: `\`uvm_analysis_imp_decl(_push)
\`uvm_analysis_imp_decl(_pop)

class fifo_scoreboard extends uvm_scoreboard;
    uvm_analysis_imp_push #(fifo_txn, fifo_scoreboard) push_imp;
    uvm_analysis_imp_pop  #(fifo_txn, fifo_scoreboard) pop_imp;
    fifo_pkt_t ref_q[$];

    function void write_push(fifo_txn txn);
        if (!txn.full_flag) ref_q.push_back(txn.wdata);
    endfunction

    function void write_pop(fifo_txn txn);
        if (!txn.empty_flag && ref_q.size() > 0) begin
            fifo_pkt_t exp = ref_q.pop_front();
            if (txn.rdata !== exp)
                \`uvm_error("SB", $sformatf("FIFO mismatch: got=0x%02h exp=0x%02h", txn.rdata.data, exp.data))
            else checked++;
        end
    endfunction
endclass`,
    signals: [
      { name: "clk",  type: "clk", wave: "pppppppppp" },
      { name: "push", type: "bit", wave: "01.1.0.0.0" },
      { name: "pop",  type: "bit", wave: "0..0.1.1.1" }
    ],
    tbSignals: [
      { name: "push_imp",  type: "bit", wave: "01.1.0.0.0" },
      { name: "pop_imp",   type: "bit", wave: "0..0.1.1.1" },
      { name: "ref_q len", type: "bus", wave: "2.3.4.3.2.", data: ["0","1","2","1","0"] },
      { name: "sb_status", type: "bus", wave: "0....2.2.2", data: ["PASS","PASS","PASS"] }
    ]
  },
  {
    id: "uvm-uart",
    file: "sim/uart_tx_rtl.v",
    rtlFile: "sim/uart_tx_rtl.v",
    tbFile: "sim/uvm_uart_tb.sv",
    simCmd: "xrun -uvm uart_tx_rtl.v uvm_uart_tb.sv +UVM_TESTNAME=uart_full_test",
    simOutput: "UVM_INFO @ COV: Coverage PASSED: 100.0% (>= 99.0% threshold · objection dropped · VCD -> uvm_uart.vcd)",
    phase: "uvm",
    phaseLabel: "UVM",
    tier: "Hard",
    title: "UVM TB — UART (Coverage-Closed)",
    blurb: "Virtual sequencer, TX/RX agents, and a run_phase that doesn't stop until coverage says so.",
    decision: "run_phase loops `while (coverage < 99.0)` instead of a fixed transaction count — 'done' is defined by coverage, not by time or a number picked in advance.",
    concepts: ["Virtual sequencer", "Coverage-driven closure", "report_phase signoff", "Objection synchronization"],
    rtlCode: `// UART TX 8N1 DUT driven by uvm_uart_tb.sv through uart_if
module uart_tx #(parameter CLK_FREQ = 50_000_000, parameter BAUD = 115_200) (
    input  wire       clk, rst_n, send,
    input  wire [7:0] data_in,
    output reg        tx,
    output wire       busy
);
    // Download complete uart_tx_rtl.v + uvm_uart_tb.sv below to simulate
endmodule`,
    tbCode: `task run_phase(uvm_phase phase);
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
      { name: "clk",     type: "clk", wave: "pppppppppp" },
      { name: "send",    type: "bit", wave: "0100100100" },
      { name: "tx_line", type: "bus", wave: "23.24.25.2", data: ["IDLE","0x1A","IDLE","0x4E","IDLE","0xFF","IDLE"] }
    ],
    tbSignals: [
      { name: "coverage %", type: "bus", wave: "2.3.4.5.6.", data: ["40%","62%","78%","91%","99%+"] },
      { name: "tx_sqr",     type: "bit", wave: "01.01.01.0" },
      { name: "rx_mon",     type: "bit", wave: "0.10.10.10" },
      { name: "objection",  type: "bit", wave: "01.......0" }
    ]
  }
];

const PHASE_META = {
  verilog: { label: "Verilog",       color: "var(--phase-verilog)", hexLight: "#c86d1a", hexDark: "#f2a65a" },
  sv:      { label: "SystemVerilog", color: "var(--phase-sv)",      hexLight: "#0c8588", hexDark: "#3ad5cc" },
  uvm:     { label: "UVM",           color: "var(--phase-uvm)",     hexLight: "#2457d6", hexDark: "#6aa4ff" }
};
